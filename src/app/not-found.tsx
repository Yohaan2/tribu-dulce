import Link from 'next/link';
import { MessageScreen } from '@/components/ui/message-screen';

export default function NotFound() {
  return (
    <MessageScreen
      title="Esta página no existe"
      action={<Link href="/dashboard" className="flex min-h-12 items-center rounded-xl bg-primary px-6 text-sm font-bold text-white">Ir al inicio</Link>}
    >
      El enlace está mal escrito o la página cambió de lugar.
    </MessageScreen>
  );
}
