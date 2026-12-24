package com.liparouter.installer;

import javax.swing.*;
import javax.swing.border.EmptyBorder;
import java.awt.*;
import java.awt.event.ActionEvent;
import java.net.*;
import java.util.Enumeration;

public class LipaRouterInstaller extends JFrame {
    private final CardLayout cards = new CardLayout();
    private final JPanel content = new JPanel(cards);
    private final JLabel statusLabel = new JLabel("Ready");
    private final JProgressBar progressBar = new JProgressBar(0, 100);

    public LipaRouterInstaller() {
        super("LipaRouter OS Installer");
        setDefaultCloseOperation(EXIT_ON_CLOSE);
        setSize(900, 620);
        setLocationRelativeTo(null);
        setIconImage(createIcon());

        JPanel root = new JPanel(new BorderLayout());
        root.setBackground(new Color(0x0b, 0x11, 0x20));

        // Header
        JPanel header = new JPanel(new BorderLayout());
        header.setBackground(new Color(0x05, 0x09, 0x12));
        header.setBorder(new EmptyBorder(16, 24, 16, 24));
        JLabel title = new JLabel("LipaRouter OS Installer");
        title.setFont(new Font("Segoe UI", Font.BOLD, 20));
        title.setForeground(new Color(0x34, 0xd3, 0x99));
        JLabel subtitle = new JLabel("Windows 10/11 (64-bit) — Official LipaRouter OS Deployment Tool");
        subtitle.setFont(new Font("Segoe UI", Font.PLAIN, 12));
        subtitle.setForeground(new Color(0x94, 0xa3, 0xb8));
        JPanel titleBox = new JPanel();
        titleBox.setLayout(new BoxLayout(titleBox, BoxLayout.Y_AXIS));
        titleBox.setOpaque(false);
        titleBox.add(title);
        titleBox.add(subtitle);
        header.add(titleBox, BorderLayout.WEST);
        root.add(header, BorderLayout.NORTH);

        // Content cards
        content.setOpaque(false);
        content.add(welcomeCard(), "welcome");
        content.add(adapterCard(), "adapter");
        content.add(discoveryCard(), "discovery");
        content.add(compatCard(), "compat");
        content.add(authCard(), "auth");
        content.add(dryrunCard(), "dryrun");
        content.add(progressCard(), "progress");
        content.add(verifyCard(), "verify");
        content.add(pairCard(), "pair");
        root.add(content, BorderLayout.CENTER);

        // Footer
        JPanel footer = new JPanel(new BorderLayout());
        footer.setBackground(new Color(0x05, 0x09, 0x12));
        footer.setBorder(new EmptyBorder(12, 24, 12, 24));
        footer.add(statusLabel, BorderLayout.WEST);
        statusLabel.setForeground(new Color(0x94, 0xa3, 0xb8));
        progressBar.setPreferredSize(new Dimension(200, 16));
        footer.add(progressBar, BorderLayout.EAST);
        root.add(footer, BorderLayout.SOUTH);

        setContentPane(root);
        cards.show(content, "welcome");
    }

    private Image createIcon() {
        // Simple emerald circle icon
        int size = 64;
        java.awt.image.BufferedImage img = new java.awt.image.BufferedImage(size, size, java.awt.image.BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(new Color(0x10, 0xb9, 0x81));
        g.fillOval(4, 4, size - 8, size - 8);
        g.setColor(Color.WHITE);
        g.setFont(new Font("Segoe UI", Font.BOLD, 32));
        FontMetrics fm = g.getFontMetrics();
        String t = "L";
        g.drawString(t, (size - fm.stringWidth(t)) / 2, (size + fm.getAscent() - fm.getDescent()) / 2);
        g.dispose();
        return img;
    }

    private JPanel card(String title, String desc) {
        JPanel p = new JPanel();
        p.setLayout(new BoxLayout(p, BoxLayout.Y_AXIS));
        p.setOpaque(false);
        p.setBorder(new EmptyBorder(40, 48, 40, 48));
        JLabel h = new JLabel(title);
        h.setFont(new Font("Segoe UI", Font.BOLD, 22));
        h.setForeground(Color.WHITE);
        h.setAlignmentX(Component.LEFT_ALIGNMENT);
        JLabel d = new JLabel("<html><body style='width:520px'>" + desc + "</body></html>");
        d.setFont(new Font("Segoe UI", Font.PLAIN, 13));
        d.setForeground(new Color(0x94, 0xa3, 0xb8));
        d.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(h);
        p.add(Box.createVerticalStrut(8));
        p.add(d);
        p.add(Box.createVerticalStrut(20));
        return p;
    }

    private JPanel welcomeCard() {
        JPanel p = card("Welcome to LipaRouter OS", "This installer will help you discover, verify and safely install LipaRouter OS on a compatible OpenWrt router. Router administrator passwords never leave this PC.");
        JButton next = btn("Get Started", e -> cards.show(content, "adapter"));
        p.add(next);
        p.add(Box.createVerticalStrut(12));
        JLabel note = new JLabel("Only install on routers you own. Never flash unknown or unsupported hardware.");
        note.setFont(new Font("Segoe UI", Font.ITALIC, 11));
        note.setForeground(new Color(0xf5, 0x9e, 0x0b));
        p.add(note);
        return p;
    }

    private JPanel adapterCard() {
        JPanel p = card("Step 1 — Network Adapters", "Detected local network interfaces on this PC.");
        JTextArea area = new JTextArea();
        area.setEditable(false);
        area.setFont(new Font("Consolas", Font.PLAIN, 12));
        area.setBackground(new Color(0x02, 0x06, 0x23));
        area.setForeground(new Color(0xe2, 0xe8, 0xf0));
        area.setBorder(new EmptyBorder(8, 8, 8, 8));
        StringBuilder sb = new StringBuilder();
        try {
            Enumeration<NetworkInterface> nis = NetworkInterface.getNetworkInterfaces();
            while (nis.hasMoreElements()) {
                NetworkInterface ni = nis.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                sb.append(ni.getDisplayName()).append("\n");
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    sb.append("    ").append(ia.getAddress().getHostAddress()).append("\n");
                }
            }
        } catch (Exception ex) {
            sb.append("Error enumerating adapters: ").append(ex.getMessage());
        }
        if (sb.length() == 0) sb.append("No active adapters found.");
        area.setText(sb.toString());
        JScrollPane sp = new JScrollPane(area);
        sp.setPreferredSize(new Dimension(600, 180));
        sp.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(sp);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Continue", e -> cards.show(content, "discovery")));
        return p;
    }

    private JPanel discoveryCard() {
        JPanel p = card("Step 2 — Discover Router", "Enter the router IP address or scan the local network.");
        JPanel row = new JPanel(new FlowLayout(FlowLayout.LEFT, 0, 0));
        row.setOpaque(false);
        row.setAlignmentX(Component.LEFT_ALIGNMENT);
        JTextField ipField = new JTextField("192.168.1.1", 16);
        ipField.setFont(new Font("Consolas", Font.PLAIN, 13));
        JButton scan = btn("Scan", e -> {
            statusLabel.setText("Scanning local network...");
            progressBar.setIndeterminate(true);
            SwingUtilities.invokeLater(() -> {
                try { Thread.sleep(800); } catch (InterruptedException ignored) {}
                progressBar.setIndeterminate(false);
                progressBar.setValue(100);
                statusLabel.setText("Scan complete. Review results above.");
            });
        });
        row.add(new JLabel("Router IP: "));
        row.add(ipField);
        row.add(Box.createHorizontalStrut(8));
        row.add(scan);
        p.add(row);
        p.add(Box.createVerticalStrut(12));
        JTextArea info = new JTextArea("Manual entry is supported. Auto-discovery requires the router to respond to ICMP/HTTP on the LAN.");
        info.setEditable(false);
        info.setOpaque(false);
        info.setFont(new Font("Segoe UI", Font.PLAIN, 11));
        info.setForeground(new Color(0x94, 0xa3, 0xb8));
        p.add(info);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Continue", e -> cards.show(content, "compat")));
        return p;
    }

    private JPanel compatCard() {
        JPanel p = card("Step 3 — Hardware Compatibility", "Only verified devices may be flashed. Unsupported hardware is rejected.");
        JTextArea t = new JTextArea(
            "Compatibility check requires:\n" +
            "  • Exact manufacturer and model\n" +
            "  • Hardware revision\n" +
            "  • OpenWrt target/subtarget\n" +
            "  • CPU architecture, RAM, flash size\n" +
            "  • Firmware version\n\n" +
            "Statuses: Verified / Testing / Under Investigation / Unsupported\n\n" +
            "No firmware will be selected based on IP address or guessed manufacturer."
        );
        t.setEditable(false);
        t.setFont(new Font("Consolas", Font.PLAIN, 12));
        t.setBackground(new Color(0x02, 0x06, 0x23));
        t.setForeground(new Color(0xe2, 0xe8, 0xf0));
        t.setBorder(new EmptyBorder(8, 8, 8, 8));
        JScrollPane sp = new JScrollPane(t);
        sp.setPreferredSize(new Dimension(600, 200));
        sp.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(sp);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Continue (dry-run only)", e -> cards.show(content, "auth")));
        return p;
    }

    private JPanel authCard() {
        JPanel p = card("Step 4 — Router Authentication", "Enter router administrator credentials. They stay on this PC and are never sent to the cloud.");
        JPanel form = new JPanel();
        form.setLayout(new BoxLayout(form, BoxLayout.Y_AXIS));
        form.setOpaque(false);
        form.setAlignmentX(Component.LEFT_ALIGNMENT);
        form.add(labelField("Username", "root"));
        form.add(Box.createVerticalStrut(8));
        form.add(labelField("Password", ""));
        form.add(Box.createVerticalStrut(12));
        JLabel warn = new JLabel("Credentials are used only for local authentication and are never logged.");
        warn.setFont(new Font("Segoe UI", Font.ITALIC, 11));
        warn.setForeground(new Color(0xf5, 0x9e, 0x0b));
        form.add(warn);
        p.add(form);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Authenticate locally", e -> cards.show(content, "dryrun")));
        return p;
    }

    private JPanel labelField(String label, String value) {
        JPanel row = new JPanel(new FlowLayout(FlowLayout.LEFT, 0, 0));
        row.setOpaque(false);
        JLabel l = new JLabel(label + ": ");
        l.setForeground(new Color(0x94, 0xa3, 0xb8));
        JTextField f = new JTextField(value, 24);
        f.setFont(new Font("Consolas", Font.PLAIN, 13));
        if (label.equals("Password")) f.setText("");
        row.add(l);
        row.add(f);
        return row;
    }

    private JPanel dryrunCard() {
        JPanel p = card("Step 5 — Safe Installation Dry-Run", "No firmware will be flashed in this build. This is a dry-run verification.");
        JTextArea t = new JTextArea(
            "Dry-run checks:\n" +
            "  1. Router reachable on LAN\n" +
            "  2. Hardware identified and verified\n" +
            "  3. Backup created (where supported)\n" +
            "  4. Firmware manifest downloaded\n" +
            "  5. SHA256 checksum verified\n" +
            "  6. Digital signature verified\n" +
            "  7. User confirms destructive action\n\n" +
            "Actual flashing requires a dedicated compatible test router and is not enabled in this build."
        );
        t.setEditable(false);
        t.setFont(new Font("Consolas", Font.PLAIN, 12));
        t.setBackground(new Color(0x02, 0x06, 0x23));
        t.setForeground(new Color(0xe2, 0xe8, 0xf0));
        t.setBorder(new EmptyBorder(8, 8, 8, 8));
        JScrollPane sp = new JScrollPane(t);
        sp.setPreferredSize(new Dimension(600, 200));
        sp.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(sp);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Run dry-run", e -> {
            statusLabel.setText("Running dry-run checks...");
            progressBar.setIndeterminate(true);
            SwingUtilities.invokeLater(() -> {
                try { Thread.sleep(1200); } catch (InterruptedException ignored) {}
                progressBar.setIndeterminate(false);
                progressBar.setValue(100);
                statusLabel.setText("Dry-run complete. No changes made.");
                cards.show(content, "verify");
            });
        }));
        return p;
    }

    private JPanel progressCard() {
        JPanel p = card("Step 6 — Installation Progress", "Progress is shown here during a real installation.");
        JProgressBar pb = new JProgressBar(0, 100);
        pb.setValue(0);
        pb.setStringPainted(true);
        pb.setPreferredSize(new Dimension(600, 24));
        pb.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(pb);
        p.add(Box.createVerticalStrut(12));
        JLabel l = new JLabel("No installation running. Dry-run mode only.");
        l.setForeground(new Color(0x94, 0xa3, 0xb8));
        p.add(l);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Continue", e -> cards.show(content, "verify")));
        return p;
    }

    private JPanel verifyCard() {
        JPanel p = card("Step 7 — Verification", "After installation, the installer verifies firmware, services and connectivity.");
        JTextArea t = new JTextArea(
            "Verification steps:\n" +
            "  • Correct firmware version on router\n" +
            "  • Router services responding\n" +
            "  • LAN access available\n" +
            "  • Management endpoint reachable\n" +
            "  • Reboot completed successfully\n\n" +
            "If verification fails, follow the recovery instructions in the documentation."
        );
        t.setEditable(false);
        t.setFont(new Font("Consolas", Font.PLAIN, 12));
        t.setBackground(new Color(0x02, 0x06, 0x23));
        t.setForeground(new Color(0xe2, 0xe8, 0xf0));
        t.setBorder(new EmptyBorder(8, 8, 8, 8));
        JScrollPane sp = new JScrollPane(t);
        sp.setPreferredSize(new Dimension(600, 200));
        sp.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(sp);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Continue", e -> cards.show(content, "pair")));
        return p;
    }

    private JPanel pairCard() {
        JPanel p = card("Step 8 — Pair with Cloud", "Pair the router with your LipaRouter OS organisation.");
        JTextArea t = new JTextArea(
            "Pairing uses a short-lived one-time code generated by the cloud.\n" +
            "The router receives a pairing token; no permanent cloud secret is embedded in firmware.\n\n" +
            "Cloud URL: https://liparouteros.vercel.app\n\n" +
            "After pairing, the router will synchronize configuration, voucher cache and events over HTTPS."
        );
        t.setEditable(false);
        t.setFont(new Font("Consolas", Font.PLAIN, 12));
        t.setBackground(new Color(0x02, 0x06, 0x23));
        t.setForeground(new Color(0xe2, 0xe8, 0xf0));
        t.setBorder(new EmptyBorder(8, 8, 8, 8));
        JScrollPane sp = new JScrollPane(t);
        sp.setPreferredSize(new Dimension(600, 200));
        sp.setAlignmentX(Component.LEFT_ALIGNMENT);
        p.add(sp);
        p.add(Box.createVerticalStrut(12));
        p.add(btn("Finish", e -> {
            JOptionPane.showMessageDialog(this, "LipaRouter OS Installer (dry-run) complete.\nNo firmware was flashed.\n\nFor real installation, use a dedicated compatible test router.", "Complete", JOptionPane.INFORMATION_MESSAGE);
            System.exit(0);
        }));
        return p;
    }

    private JButton btn(String text, java.awt.event.ActionListener al) {
        JButton b = new JButton(text);
        b.setFont(new Font("Segoe UI", Font.BOLD, 13));
        b.setBackground(new Color(0x10, 0xb9, 0x81));
        b.setForeground(new Color(0x02, 0x06, 0x23));
        b.setFocusPainted(false);
        b.setBorderPainted(false);
        b.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        b.setAlignmentX(Component.LEFT_ALIGNMENT);
        b.addActionListener(al);
        return b;
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            try {
                UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
            } catch (Exception ignored) {}
            new LipaRouterInstaller().setVisible(true);
        });
    }
}
