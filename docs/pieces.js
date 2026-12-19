const art={
p:'M23 16a9 9 0 1 1 18 0q0 6-5 10 1 12 10 17v5H18v-5q9-5 10-17-5-4-5-10Z',
r:'M15 48l4-6 2-18-6-4V8h8v7h5V8h8v7h5V8h8v12l-6 4 2 18 4 6ZM20 24h24M19 42h26',
n:'M14 48q1-8 12-16l7-10-12 9-7 1-5-7 11-14 8-1 2-6 7 5q16 5 15 39ZM23 17l1-1M41 17q9 9 6 23M14 26l1-1',
b:'M16 48q1-6 9-8l1-6Q8 26 32 8q24 18 6 26l1 6q8 2 9 8ZM26 34h12M25 40h14M37 15l-8 10M29 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
q:'M16 48l5-9L10 15l14 12 8-17 8 17 14-12-11 24 5 9ZM21 39h22M21 34h22M7 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M29 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M51 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
k:'M32 3v15M25 9h14M17 48l3-10C-3 13 24 10 32 26 40 10 67 13 44 38l3 10ZM20 38q12-5 24 0M32 26v9M19 43q13-4 26 0'}
export function piece(t,c){const f=c==='w'?'var(--ivory)':'var(--ink)',s=c==='w'?'#1d2631':'#111722'
return '<svg aria-hidden="true" viewBox="0 0 64 64"><g fill="'+f+'" stroke="'+s+'" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="'+art[t]+'"/><path d="M16 48h32l5 7v3H11v-3Z"/></g>'+(c==='b'?'<path d="M17 49h30" stroke="#ffffff66" stroke-width="2"/>':'')+'</svg>'}
