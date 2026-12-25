import { once } from 'node:events';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

/** Real Node HTTP messages over an in-memory transport; no listener or network required. */
class MemorySocket extends Socket {
  readonly chunks: Buffer[] = [];

  override _write(chunk: Buffer, _encoding: BufferEncoding, callback: (error?: Error | null) => void) {
    this.chunks.push(Buffer.from(chunk));
    callback();
  }

  override _writev(chunks: { chunk: Buffer; encoding: BufferEncoding }[], callback: (error?: Error | null) => void) {
    for (const { chunk } of chunks) this.chunks.push(Buffer.from(chunk));
    callback();
  }
}

export function createHttpTestClient(handler: (req: IncomingMessage, res: ServerResponse) => Promise<unknown> | unknown) {
  return async (path: string, init: RequestInit = {}): Promise<Response> => {
    const socket = new MemorySocket();
    const request = new IncomingMessage(socket);
    request.url = path;
    request.method = (init.method ?? 'GET').toUpperCase();
    request.httpVersion = '1.1';
    request.httpVersionMajor = 1;
    request.httpVersionMinor = 1;
    const headers = new Headers(init.headers);
    request.headers = Object.fromEntries(headers.entries());
    request.rawHeaders = [...headers.entries()].flat();
    // Mark the already-buffered request as complete, as the HTTP parser would.
    request.complete = true;
    if (init.body != null) {
      if (typeof init.body !== 'string') throw new Error('The test client accepts string request bodies.');
      request.push(Buffer.from(init.body));
    }
    request.push(null);

    const response = new ServerResponse(request);
    response.assignSocket(socket);
    // Delimit the response body by the end of this in-memory connection.
    response.useChunkedEncodingByDefault = false;
    const finished = once(response, 'finish');
    try {
      await handler(request, response);
      await finished;
      // Read the serialized headers and body, not a mocked sendJson result.
      const wire = Buffer.concat(socket.chunks).toString('utf8');
      const separator = wire.indexOf('\r\n\r\n');
      if (separator < 0) throw new Error('Incomplete HTTP response.');
      const [statusLine, ...headerLines] = wire.slice(0, separator).split('\r\n');
      const status = Number(statusLine.split(' ')[1]);
      const responseHeaders = new Headers();
      for (const line of headerLines) {
        const colon = line.indexOf(':');
        if (colon > 0) responseHeaders.append(line.slice(0, colon), line.slice(colon + 1).trim());
      }
      const body = [204, 205, 304].includes(status) || request.method === 'HEAD' ? null : wire.slice(separator + 4);
      return new Response(body, { status, headers: responseHeaders });
    } finally {
      response.detachSocket(socket);
      socket.destroy();
    }
  };
}
