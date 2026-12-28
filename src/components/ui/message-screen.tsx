interface MessageScreenProps {
  title: string;
  children: React.ReactNode;
  action: React.ReactNode;
}

/** Pantalla completa con un mensaje y una acción, para errores y páginas que no existen. */
export function MessageScreen({ title, children, action }: MessageScreenProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-black text-primary">{title}</h1>
      <p className="max-w-sm text-base text-slate-700">{children}</p>
      {action}
    </main>
  );
}
