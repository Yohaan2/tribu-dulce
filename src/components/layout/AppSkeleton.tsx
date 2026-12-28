/** Estructura de la app mientras se comprueba la sesión, para no arrancar en blanco. */
export function AppSkeleton({ title = 'Tribu Dulce' }: { title?: string }) {
  return (
    <div role="status" aria-label="Cargando" className="flex h-dvh w-full flex-col overflow-hidden bg-background-alt md:pl-64">
      <div className="flex h-16 shrink-0 items-center border-b border-slate-100 bg-white px-6">
        <p className="ml-13 text-xl font-bold text-primary md:ml-0">{title}</p>
      </div>
      <div className="flex-1 animate-pulse space-y-4 p-5" aria-hidden>
        <div className="h-12 rounded-2xl bg-white" />
        <div className="h-32 rounded-2xl bg-white" />
        <div className="h-32 rounded-2xl bg-white" />
      </div>
      <div className="h-16 shrink-0 border-t border-slate-100 bg-white md:hidden" />
    </div>
  );
}
