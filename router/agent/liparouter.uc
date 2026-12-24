#!/usr/bin/ucode
/**
 * LipaRouter OS — Lightweight OpenWrt Voucher & Offline Auth Agent
 * Inspired by RoseNet-Captive-Portal (GPL-3.0) ucode pattern.
 *
 * Subcommands:
 *   redeem <code> <ip> <mac>
 *     -> OK <duration_mins> <up_kbps> <down_kbps> <up_quota_kB> <down_quota_kB> (exit 0)
 *     -> ERR <reason> (exit 1)
 *   check <mac>
 *     -> OK <rem_mins> <up_kbps> <down_kbps> <up_quota_kB> <down_quota_kB> (exit 0)
 *     -> NONE (exit 1)
 */

import * as fs from 'fs';

const CACHE_FILE = getenv('LIPAROUTER_CACHE') || '/etc/liparouter/cache.json';
const QUEUE_FILE = getenv('LIPAROUTER_QUEUE') || '/tmp/liparouter/queue.jsonl';

function loadCache() {
	let raw = fs.readfile(CACHE_FILE);
	if (!raw) return { vouchers: [], sessions: {} };
	try {
		return json(raw);
	} catch (e) {
		return { vouchers: [], sessions: {} };
	}
}

function saveCacheAtomic(data) {
	let tmp = CACHE_FILE + '.tmp';
	fs.writefile(tmp, sprintf('%J', data));
	fs.rename(tmp, CACHE_FILE);
}

function queueEvent(eventType, payload) {
	let dir = fs.dirname(QUEUE_FILE);
	if (!fs.stat(dir)) fs.mkdir(dir);
	let ev = {
		event_id: sprintf('%d-%s-%s', time(), eventType, payload.code || payload.mac || 'sys'),
		event_type: eventType,
		payload: payload
	};
	let existing = fs.readfile(QUEUE_FILE) || '';
	fs.writefile(QUEUE_FILE, existing + sprintf('%J\n', ev));
}

function cmdRedeem(code, ip, mac) {
	code = uc(trim(code || ''));
	if (!match(code, /^[A-Z0-9]{6,20}$/)) {
		print('ERR Invalid voucher format\n');
		exit(1);
	}

	let cache = loadCache();
	let now = time();
	let found = null;

	for (let i = 0; i < length(cache.vouchers || []); i++) {
		let v = cache.vouchers[i];
		if (uc(v.code) == code) {
			found = v;
			break;
		}
	}

	if (!found) {
		print('ERR Voucher not found in local cache\n');
		exit(1);
	}
	if (found.status != 'unused' && !(found.status == 'active' && found.bound_mac == mac)) {
		print('ERR Voucher already used\n');
		exit(1);
	}

	let dur = int(found.duration_minutes || 60);
	let upKbps = int(found.upload_kbps || 1024);
	let downKbps = int(found.download_kbps || 2048);
	let downQuotaKb = found.data_limit_mb ? int(found.data_limit_mb) * 1024 : 0;

	found.status = 'active';
	found.bound_mac = mac;
	found.activated_at = now;
	found.expires_at = now + (dur * 60);
	saveCacheAtomic(cache);

	queueEvent('voucher_redeemed', { code: code, ip: ip, mac: mac, duration_minutes: dur });
	printf('OK %d %d %d 0 %d\n', dur, upKbps, downKbps, downQuotaKb);
	exit(0);
}

function cmdCheck(mac) {
	let cache = loadCache();
	let now = time();
	for (let i = 0; i < length(cache.vouchers || []); i++) {
		let v = cache.vouchers[i];
		if (v.status == 'active' && v.bound_mac == mac && int(v.expires_at || 0) > now) {
			let rem = int((int(v.expires_at) - now) / 60);
			let upKbps = int(v.upload_kbps || 1024);
			let downKbps = int(v.download_kbps || 2048);
			let downQuotaKb = v.data_limit_mb ? int(v.data_limit_mb) * 1024 : 0;
			printf('OK %d %d %d 0 %d\n', rem, upKbps, downKbps, downQuotaKb);
			exit(0);
		}
	}
	print('NONE\n');
	exit(1);
}

let action = ARGV[0] || '';
if (action == 'redeem') {
	cmdRedeem(ARGV[1], ARGV[2] || '', ARGV[3] || '');
} else if (action == 'check') {
	cmdCheck(ARGV[1] || '');
} else {
	print('ERR Unknown command\n');
	exit(1);
}
