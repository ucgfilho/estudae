import { BasicTracerProvider, SimpleSpanProcessor, ConsoleSpanExporter } from '@opentelemetry/sdk-trace-base';
import { SpanKind } from '@opentelemetry/api';
import type { ServerResponse } from 'node:http';

const slow = new SimpleSpanProcessor(new ConsoleSpanExporter());
const tracer = new BasicTracerProvider({
  spanProcessors: [{
    onStart() {},
    onEnd(span) {
      const [seconds, nanos] = span.duration;
      if (seconds * 1000 + nanos / 1e6 >= 500) slow.onEnd(span);
    },
    shutdown: () => slow.shutdown(),
    forceFlush: () => slow.forceFlush(),
  }],
}).getTracer('estudae');

export function traceRequest(path: string, method: string, res: ServerResponse) {
  const route = /^\/api\/(health|auth\/(login|register|logout|me)|study-data(\/(batch|workspace|contests|reset|error-notes\/flashcards\/generate))?)$/.test(path)
    ? path : '/api/other';
  const span = tracer.startSpan(method + ' ' + route, { kind: SpanKind.SERVER, attributes: { 'http.route': route } });
  const finish = () => {
    res.off('close', finish);
    res.off('finish', finish);
    span.setAttribute('http.response.status_code', res.statusCode);
    span.end();
  };
  res.once('finish', finish);
  res.once('close', finish);
}
