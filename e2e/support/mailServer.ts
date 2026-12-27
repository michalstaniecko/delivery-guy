import { createServer, type AddressInfo, type Socket } from 'node:net';

/** Takes emails over SMTP like a real server, and keeps them for the test. */
export async function startMailServer() {
  const emails: string[] = [];
  const server = createServer((socket) => receiveEmails(socket, emails));
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  return {
    port: (server.address() as AddressInfo).port,
    /** The code from the latest email to the address. */
    codeFor: (address: string) => {
      const email = emails.filter((text) => text.includes(`To: ${address}\r\n`)).at(-1);
      return email?.match(/Kod logowania: (\d+)/)?.[1];
    },
    stop: () => server.close(),
  };
}

function receiveEmails(socket: Socket, emails: string[]): void {
  let received = '';
  let isInEmail = false;
  const reply = (text: string) => socket.write(`${text}\r\n`);
  reply('220 localhost');
  socket.on('error', () => {});
  socket.on('data', (chunk) => {
    received += chunk.toString();
    for (;;) {
      const end = isInEmail ? '\r\n.\r\n' : '\r\n';
      const length = received.indexOf(end);
      if (length < 0) return;
      const text = received.slice(0, length);
      received = received.slice(length + end.length);
      if (isInEmail) {
        emails.push(text);
        isInEmail = false;
        reply('250 OK');
      } else if (text === 'DATA') {
        isInEmail = true;
        reply('354 Go on');
      } else if (text === 'QUIT') {
        reply('221 Bye');
        socket.end();
      } else {
        reply('250 OK');
      }
    }
  });
}
