'use client';

import React, { useState, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { LoadError } from '@/components/ui/load-error';
import { useSalesCalendar } from '@/hooks/useSales';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrencyUsd } from '@/lib/utils';
import { useRouter } from 'next/navigation';

interface DayData {
  dayNum: number;
  salesCount: number;
  totalUsd: number;
  isClosed?: boolean;
}

export default function CalendarPage() {
  const router = useRouter();
  const [currentMonth, setCurrentMonth] = useState(new Date()); // Por defecto el mes actual de forma dinámica
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const { data: dailySales, isLoadingError: loadFailed, isFetching, refetch } = useSalesCalendar(`${year}-${String(month + 1).padStart(2, '0')}`);

  // Días del mes actual
  const daysInMonth = useMemo(() => {
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Domingo, 1 = Lunes...
    const emptyDaysCount = (firstDayIndex === 0 ? 7 : firstDayIndex) - 1;

    const days: (DayData | null)[] = [];

    // Células vacías del mes anterior para alinear la cuadrícula
    for (let i = 0; i < emptyDaysCount; i++) {
      days.push(null);
    }

    const realSalesMap = new Map(dailySales?.map((day) => [day.day, day]));

    for (let d = 1; d <= totalDays; d++) {
      const daySales = realSalesMap.get(d);
      if (daySales) {
        days.push({
          dayNum: d,
          salesCount: daySales.count,
          totalUsd: daySales.total_usd,
          isClosed: false,
        });
      } else {
        // Por defecto, domingos cerrados si no hay ventas registradas
        const dayOfWeek = new Date(year, month, d).getDay();
        days.push({
          dayNum: d,
          salesCount: 0,
          totalUsd: 0,
          isClosed: dayOfWeek === 0, // Cerrado los domingos
        });
      }
    }

    return days;
  }, [dailySales, year, month]);

  // Calcular el máximo de ventas del mes para la escala dinámica de colores
  const maxSalesInMonth = useMemo(() => {
    const salesCounts = daysInMonth
      .filter((day): day is DayData => day !== null)
      .map((day) => day.salesCount);
    return Math.max(...salesCounts, 1); // Mínimo 1 para evitar división por cero
  }, [daysInMonth]);

  // Paleta de colores dinámica basada en el porcentaje de ventas del mes
  const getCellBgColor = (salesCount: number, isClosed?: boolean) => {
    if (isClosed) return 'bg-white';
    if (salesCount === 0) return 'bg-white';
    
    // Calcular el porcentaje de ventas respecto al máximo del mes
    const percentage = (salesCount / maxSalesInMonth) * 100;
    
    // Escala dinámica de 5 niveles basada en porcentaje
    if (percentage >= 80) return 'bg-[#D9A09D]'; // 80-100%: Muy oscuro (máximo volumen)
    if (percentage >= 60) return 'bg-[#E3B9B6]'; // 60-79%: Oscuro
    if (percentage >= 40) return 'bg-[#EBCBC9]'; // 40-59%: Medio
    if (percentage >= 20) return 'bg-[#F2DCDA]'; // 20-39%: Claro
    return 'bg-[#FAE8E6]';                       // 1-19%: Muy claro
  };

  const getCellTextColor = (salesCount: number, isClosed?: boolean) => {
    if (isClosed) return 'text-slate-600';
    if (salesCount === 0) return 'text-slate-600';
    return 'text-primary'; // Usar color chocolate/marrón de la paleta principal
  };

  const getMonthName = (date: Date) => {
    const months = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    // Día 1: el 31 de un mes saltaría el siguiente si es más corto
    setCurrentMonth(new Date(year, month + (direction === 'next' ? 1 : -1), 1));
    setSelectedDay(null); // Cerrar detalle al cambiar de mes
  };

  const selectedDaySales = dailySales?.find((day) => day.day === selectedDay);

  const handleDayClick = (dayNum: number, isClosed?: boolean, salesCount?: number) => {
    if (isClosed && (!salesCount || salesCount === 0)) return;
    setSelectedDay(dayNum);
  };

  const formatDetailDate = (day: number) => {
    const months = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return `${day} de ${months[month].toLowerCase()} de ${year}`;
  };

  return (
    <MainLayout title="Calendario">
      <div className="max-w-4xl mx-auto space-y-6 relative pb-20">

        {/* Selector de fecha estilo píldora como en la imagen */}
        <div className="flex items-center gap-2 bg-[#FAF5F3] border border-[#EADED9] p-1.5 rounded-full w-fit">
          <button 
            onClick={() => navigateMonth('prev')}
            className="p-3 rounded-full hover:bg-white text-primary-hover active:scale-95 transition-all"
            aria-label="Mes anterior"
          >
            <ChevronLeft size={16} className="stroke-[2.5]" />
          </button>
          
          <span className="bg-primary text-white px-5 py-2 rounded-full text-xs font-black tracking-wider shadow-sm select-none">
            {getMonthName(currentMonth)}
          </span>

          <button 
            onClick={() => navigateMonth('next')}
            className="p-3 rounded-full hover:bg-white text-primary-hover active:scale-95 transition-all"
            aria-label="Mes siguiente"
          >
            <ChevronRight size={16} className="stroke-[2.5]" />
          </button>

        </div>

        {loadFailed && <LoadError what="las ventas" onRetry={refetch} isRetrying={isFetching} />}

        {/* Cuadrícula del Calendario */}
        <div className="border border-[#EADED9] rounded-3xl overflow-hidden bg-white shadow-sm">
          {/* Cabecera de días de la semana con fondo crema muy suave */}
          <div className="grid grid-cols-7 text-center py-4 border-b border-[#EADED9] bg-[#FAF8F6]">
            {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => (
              <div 
                key={day} 
                className={`text-xs font-black tracking-wide ${day === 'Sáb' || day === 'Dom' ? 'text-primary-hover' : 'text-slate-600'}`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Días en Cuadrícula Continua */}
          <div className="grid grid-cols-7 bg-[#EADED9] gap-[1px]">
            {daysInMonth.map((day, index) => {
              if (day === null) {
                return (
                  <div 
                    key={`empty-${index}`} 
                    className="bg-white min-h-[95px] md:min-h-[110px]"
                  />
                );
              }

              const hasSales = day.salesCount > 0;
              const isSelectedDay = selectedDay === day.dayNum;

              return (
                <button
                  type="button"
                  key={`day-${day.dayNum}`}
                  aria-label={`${formatDetailDate(day.dayNum)}: ${day.salesCount} ${day.salesCount === 1 ? 'venta' : 'ventas'}, ${formatCurrencyUsd(day.totalUsd)}`}
                  onClick={() => handleDayClick(day.dayNum, day.isClosed, day.salesCount)}
                  className={`relative flex flex-col justify-between p-1 min-h-[95px] md:min-h-[110px] transition-all select-none group cursor-pointer
                    ${getCellBgColor(day.salesCount, day.isClosed)}
                    ${isSelectedDay ? 'ring-2 ring-inset ring-primary z-10 font-bold bg-[#A3605D] text-white shadow-md' : 'hover:bg-slate-50/50'}
                  `}
                >
                  {/* Número del día */}
                  <span className={`text-xs font-semibold leading-none ${isSelectedDay ? 'text-white' : getCellTextColor(day.salesCount, day.isClosed)}`}>
                    {day.dayNum}
                  </span>

                  {/* Estado central / Montos */}
                  <div className="flex flex-col items-end justify-end flex-1 py-1 text-right">
                    {day.isClosed && !hasSales ? (
                      <span className={`text-xs font-bold italic ${isSelectedDay ? 'text-white/80' : 'text-slate-600'}`}>
                        Cerrado
                      </span>
                    ) : hasSales ? (
                      <div className="space-y-0.5">
                        <span className={`block text-xs md:text-sm font-semibold tracking-tight ${isSelectedDay ? 'text-white' : 'text-primary'}`}>
                          ${day.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        </span>
                        <span className={`block text-xs tracking-tight ${isSelectedDay ? 'text-white/80' : 'text-primary'}`}>
                          {day.salesCount} {day.salesCount === 1 ? 'vta' : 'vtas'}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Leyenda inferior */}
        <div className="flex items-center justify-center gap-3 text-xs text-slate-600 font-bold mt-2">
          <span className="text-slate-600 font-medium">Volumen de ventas:</span>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 bg-white border border-[#EADED9] rounded-sm" title="0 ventas"></div>
            <div className="w-4 h-4 bg-[#F2DCDA] rounded-sm" title="Bajo"></div>
            <div className="w-4 h-4 bg-[#EBCBC9] rounded-sm" title="Medio"></div>
            <div className="w-4 h-4 bg-[#E3B9B6] rounded-sm" title="Alto"></div>
            <div className="w-4 h-4 bg-[#D9A09D] rounded-sm" title="Muy Alto"></div>
          </div>
          <span className="text-slate-600 font-medium text-xs ml-1">Alto</span>
        </div>

        {selectedDay !== null && (
          <Dialog
            title={formatDetailDate(selectedDay)}
            onClose={() => setSelectedDay(null)}
            footer={<Button onClick={() => router.push('/sales-history')} className="w-full">Ver el historial de ventas</Button>}
          >
            <div className="space-y-5">
              <p className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
                <span className="text-sm text-slate-700">
                  {selectedDaySales?.count ?? 0} {selectedDaySales?.count === 1 ? 'venta' : 'ventas'}
                </span>
                <strong className="text-lg font-black text-primary">{formatCurrencyUsd(selectedDaySales?.total_usd ?? 0)}</strong>
              </p>
              {selectedDaySales && (
                <section>
                  <h3 className="mb-2 text-sm font-bold text-slate-700">Productos más vendidos</h3>
                  <ul className="divide-y divide-slate-100">
                    {selectedDaySales.top_products.map((product) => (
                      <li key={product.name} className="flex justify-between gap-3 py-2 text-sm">
                        <span className="break-words text-slate-700">{product.name}</span>
                        <strong className="shrink-0">{formatCurrencyUsd(product.total_usd)}</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </Dialog>
        )}

      </div>
    </MainLayout>
  );
}
