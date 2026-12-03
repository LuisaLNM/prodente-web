import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { addDias, dataLonga, MESES, parseYmd, ymd } from '../../lib/format';
import { Skeleton } from '../ui/Display';
import { proximoDiaUtil } from '../util';

/**
 * Seletor de data + horário livre.
 * Os horários vêm do servidor (AJAX: GET /api/agenda/horarios?tipo=&data=), que já
 * desconta almoço, fim de expediente e atendimentos marcados. Ao remarcar,
 * "ignorar" = id do próprio atendimento (para ele não "ocupar" o próprio horário).
 */
type Props = {
    tipo: number | null;
    data: string;
    hora: string;
    onData: (d: string) => void;
    onHora: (h: string) => void;
    ignorar?: number;
    erroHora?: string;
    /** true = uma coluna só (dentro da gaveta lateral, que é estreita) */
    compacto?: boolean;
};

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export function SlotPicker({ tipo, data, hora, onData, onHora, ignorar, erroHora, compacto }: Props) {
    const [mes, setMes] = useState(() => {
        const d = data ? parseYmd(data) : new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });
    const hoje = ymd(new Date());

    const q = useQuery({
        queryKey: ['horarios', tipo, data, ignorar ?? null],
        queryFn: async () =>
            (await api.get<{ horarios: string[] }>('/agenda/horarios', { params: { tipo, data, ignorar } })).data.horarios,
        enabled: !!tipo && !!data,
        staleTime: 15_000,
    });

    // Se o horário escolhido deixou de existir (trocou o tipo/dia), limpa a escolha.
    useEffect(() => {
        if (q.data && hora && !q.data.includes(hora)) onHora('');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q.data]);

    // Monta a grade do mês começando na segunda-feira.
    const dias = useMemo(() => {
        const inicio = addDias(mes, -((mes.getDay() + 6) % 7));
        return Array.from({ length: 42 }, (_, i) => addDias(inicio, i));
    }, [mes]);

    const manha = (q.data ?? []).filter((h) => h < '12:00');
    const tarde = (q.data ?? []).filter((h) => h >= '12:00');

    const escolherDia = (d: Date) => {
        onData(ymd(d));
        if (d.getMonth() !== mes.getMonth()) setMes(new Date(d.getFullYear(), d.getMonth(), 1));
    };

    return (
        <div className={clsx('grid gap-5', !compacto && 'lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]')}>
            <div className={clsx('rounded-2xl bg-surface p-3.5 ring-1 ring-line ring-inset', compacto && 'mx-auto w-full max-w-[340px]')}>
                <div className="mb-2 flex items-center justify-between">
                    <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-full hover:bg-surface-2" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} aria-label="Mês anterior">
                        <ChevronLeft className="size-4" />
                    </button>
                    <span className="text-sm font-semibold capitalize" aria-live="polite">
                        {MESES[mes.getMonth()]} {mes.getFullYear()}
                    </span>
                    <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-full hover:bg-surface-2" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} aria-label="Próximo mês">
                        <ChevronRight className="size-4" />
                    </button>
                </div>
                <div className="grid grid-cols-7 gap-0.5 text-center" role="grid" aria-label="Calendário">
                    {SEMANA.map((s) => (
                        <span key={s} className="pb-1 text-[11px] font-medium text-muted uppercase" role="columnheader">
                            {s}
                        </span>
                    ))}
                    {dias.map((d) => {
                        const k = ymd(d);
                        const fora = d.getMonth() !== mes.getMonth();
                        const domingo = d.getDay() === 0;
                        const sel = k === data;
                        return (
                            <button
                                key={k}
                                type="button"
                                role="gridcell"
                                aria-selected={sel}
                                aria-label={dataLonga(k)}
                                disabled={domingo}
                                onClick={() => escolherDia(d)}
                                className={clsx(
                                    'tabular grid aspect-square cursor-pointer place-items-center rounded-full text-[13px] transition',
                                    sel ? 'bg-btn font-semibold text-on-btn' : 'hover:bg-surface-2',
                                    !sel && k === hoje && 'font-semibold text-brand-ink ring-1 ring-brand ring-inset',
                                    !sel && (fora || k < hoje) && 'text-muted',
                                    domingo && 'cursor-not-allowed line-through opacity-40 hover:bg-transparent',
                                )}
                            >
                                {d.getDate()}
                            </button>
                        );
                    })}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                    <button type="button" className="h-8 cursor-pointer rounded-full bg-surface-2 px-3 text-[12.5px] font-medium hover:bg-brand-soft" onClick={() => escolherDia(new Date())}>
                        Hoje
                    </button>
                    <button type="button" className="h-8 cursor-pointer rounded-full bg-surface-2 px-3 text-[12.5px] font-medium hover:bg-brand-soft" onClick={() => escolherDia(proximoDiaUtil())}>
                        Próximo dia útil
                    </button>
                </div>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
                <p className="text-sm font-medium first-letter:uppercase">{data ? dataLonga(data) : 'Escolha um dia'}</p>
                {!tipo ? (
                    <p className="rounded-xl bg-surface-2 px-4 py-3 text-[13.5px] text-muted">Escolha o tipo de atendimento para ver os horários livres.</p>
                ) : !data ? null : q.isLoading ? (
                    <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 12 }, (_, i) => (
                            <Skeleton key={i} className="h-10 w-[72px] rounded-full" />
                        ))}
                    </div>
                ) : q.isError ? (
                    <p className="text-sm text-danger">Não foi possível carregar os horários.</p>
                ) : !q.data?.length ? (
                    <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-4 py-3 text-[13.5px] text-muted">
                        <Clock className="size-4" aria-hidden="true" /> Nenhum horário livre neste dia para esse tipo.
                    </p>
                ) : (
                    [
                        ['Manhã', manha],
                        ['Tarde', tarde],
                    ].map(([rot, lista]) =>
                        (lista as string[]).length ? (
                            <div key={rot as string} className="flex flex-col gap-2">
                                <span className="text-xs font-semibold tracking-[.06em] text-muted uppercase">{rot as string}</span>
                                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Horários da ${(rot as string).toLowerCase()}`}>
                                    {(lista as string[]).map((h) => (
                                        <button
                                            key={h}
                                            type="button"
                                            role="radio"
                                            aria-checked={h === hora}
                                            onClick={() => onHora(h)}
                                            className={clsx(
                                                'tabular h-10 min-w-[70px] cursor-pointer rounded-full px-3 font-mono text-[13px] transition',
                                                h === hora ? 'bg-btn text-on-btn shadow-soft' : 'bg-surface ring-1 ring-line ring-inset hover:bg-brand-soft hover:ring-brand',
                                            )}
                                        >
                                            {h}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : null,
                    )
                )}
                {erroHora && (
                    <p className="text-[13px] text-danger" role="alert">
                        {erroHora}
                    </p>
                )}
            </div>
        </div>
    );
}
