import tls from "tls";

export interface WelcomeEmailResult {
  sent: boolean;
  note?: string;
}

export class MailerService {
  public isConfigured(): boolean {
    return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_APP_PASSWORD?.trim());
  }

  private escapeHeader(value: string): string {
    return value.replace(/[\r\n]+/g, " ").trim();
  }

  private sendSmtpCommand(socket: tls.TLSSocket, command?: string): Promise<string> {
    return new Promise((resolve, reject) => {
      let buffer = "";
      const onData = (chunk: Buffer) => {
        buffer += chunk.toString("utf8");
        const lines = buffer.split("\r\n").filter(Boolean);
        const lastLine = lines[lines.length - 1] || "";
        if (/^\d{3} /.test(lastLine)) {
          cleanup();
          resolve(buffer);
        }
      };
      const onError = (err: Error) => {
        cleanup();
        reject(err);
      };
      const cleanup = () => {
        socket.off("data", onData);
        socket.off("error", onError);
      };

      socket.on("data", onData);
      socket.on("error", onError);

      if (command !== undefined) {
        socket.write(`${command}\r\n`);
      }
    });
  }

  public async sendWelcomeCredentialsEmail(params: {
    to: string;
    fullName: string;
    password: string;
  }): Promise<WelcomeEmailResult> {
    if (!this.isConfigured()) {
      return {
        sent: false,
        note: "SMTP email is not configured yet. Add SMTP_USER and SMTP_APP_PASSWORD to backend/.env.",
      };
    }

    const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT || 465);
    const user = process.env.SMTP_USER!.trim();
    const pass = process.env.SMTP_APP_PASSWORD!.trim().replace(/\s+/g, "");
    const from = this.escapeHeader(process.env.SMTP_FROM?.trim() || `Robotech Store <${user}>`);
    const loginUrl = process.env.APP_LOGIN_URL?.trim() || "http://localhost:3000/login";

    const subject = "Your Robotech-Store Login Credentials";
    const body = [
      `Hello ${params.fullName},`,
      "",
      "Your Robotech-Store customer account has been created by the admin team.",
      "",
      `Login URL: ${loginUrl}`,
      `Email: ${params.to}`,
      `Password: ${params.password}`,
      "",
      "For your security, please keep these credentials safe.",
      "",
      "Regards,",
      "Robotech-Store Team",
    ].join("\r\n");

    const socket = tls.connect({ host, port, servername: host });
    socket.setTimeout(12_000, () => {
      socket.destroy(new Error("SMTP connection timed out"));
    });

    try {
      await new Promise<void>((resolve, reject) => {
        socket.once("secureConnect", () => resolve());
        socket.once("error", reject);
      });

      await this.sendSmtpCommand(socket);
      await this.sendSmtpCommand(socket, "EHLO robotechstore.local");
      await this.sendSmtpCommand(socket, "AUTH LOGIN");
      await this.sendSmtpCommand(socket, Buffer.from(user).toString("base64"));
      const authRes = await this.sendSmtpCommand(socket, Buffer.from(pass).toString("base64"));
      if (!authRes.startsWith("235")) {
        throw new Error("SMTP authentication failed. Check SMTP_USER and SMTP_APP_PASSWORD.");
      }

      await this.sendSmtpCommand(socket, `MAIL FROM:<${user}>`);
      await this.sendSmtpCommand(socket, `RCPT TO:<${this.escapeHeader(params.to)}>`);
      await this.sendSmtpCommand(socket, "DATA");

      const message = [
        `From: ${from}`,
        `To: <${this.escapeHeader(params.to)}>`,
        `Subject: ${this.escapeHeader(subject)}`,
        "MIME-Version: 1.0",
        'Content-Type: text/plain; charset="UTF-8"',
        "",
        body,
        ".",
      ].join("\r\n");

      const dataRes = await this.sendSmtpCommand(socket, message);
      if (!dataRes.startsWith("250")) {
        throw new Error("SMTP server rejected the email message.");
      }

      await this.sendSmtpCommand(socket, "QUIT");
      return { sent: true };
    } catch (err) {
      return {
        sent: false,
        note: (err as Error).message || "Failed to send welcome email.",
      };
    } finally {
      socket.end();
    }
  }
}

export const mailerService = new MailerService();
