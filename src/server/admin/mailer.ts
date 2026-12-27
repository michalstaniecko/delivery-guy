import nodemailer from 'nodemailer';
import { CODE_MINUTES } from './loginCodes';

export type SendCode = (email: string, code: string) => Promise<void>;

export interface MailConfig {
  host: string;
  /** Encrypted from the first byte on 465; other ports switch to encryption with STARTTLS. */
  port: number;
  /** Missing for a mail server that lets everyone send. */
  login: { user: string; pass: string } | undefined;
  from: string;
}

const IMPLICIT_TLS_PORT = 465;
const TIMEOUT_MS = 15_000;

/** Without a mail server the codes go to the log, which only the owner of the server reads. */
export function createCodeSender(mail: MailConfig | undefined): SendCode {
  if (!mail) {
    return async (email, code) => {
      console.log(`Login code for ${email}: ${code} (set SMTP_HOST to send it by email)`);
    };
  }
  const transporter = nodemailer.createTransport({
    host: mail.host,
    port: mail.port,
    secure: mail.port === IMPLICIT_TLS_PORT,
    // A password must never travel in the open.
    ...(mail.login && { auth: mail.login, requireTLS: true }),
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  return async (email, code) => {
    await transporter.sendMail({
      from: mail.from,
      to: email,
      subject: `${code} to Twój kod do panelu Delivery Guy`,
      text: [
        `Kod logowania: ${code}`,
        `Jest ważny ${CODE_MINUTES} minut i działa raz, w przeglądarce, w której o niego poproszono.`,
        'Jeśli to nie Ty próbujesz się zalogować, zignoruj tę wiadomość.',
      ].join('\n\n'),
    });
  };
}
