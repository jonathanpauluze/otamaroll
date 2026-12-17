# Otamaroll

Pista horizontal (estilo "railway") para acompanhar músicas no Otamatone: as notas vêm da direita e são tocadas quando chegam ao braço desenhado à esquerda. Grave em cima, agudo embaixo, como no instrumento na mão.

Plano completo e decisões: [docs/PLAN.md](docs/PLAN.md).

## Rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173 e também na rede local (URL "Network")
npm test         # testes da lógica (MIDI, transposição, layout)
npm run build
```

Para abrir no tablet ou celular, use a URL "Network" que o Vite mostra (mesmo Wi-Fi).

## Entrega 1 (POC)

- Pista no modo Clássico (espaçamento igual por semitom, enquadrada na faixa da música), em PixiJS
- Importar MIDI (`.mid`): escolha de trilha, acordes reduzidos à nota mais aguda, com aviso
- Transposição automática para a faixa confortável (Standard, MID: G#3 + 18 semitons) e ajuste manual ±½ / ±8ª
- Andamento 25–150% (duplo clique volta a 100%) e zoom horizontal separado
- Loop A-B, contagem de 1 compasso, áudio guia (Tone.js) com volume e mudo
- Nomes C D E ou Dó Ré Mi; configurações e última música salvas no navegador
- Atalhos: espaço (tocar/pausar), ←/→ (±2 s), A/B (loop), Esc (limpar loop)

## Estrutura

- `src/core`: formato interno (`Chart`), importação MIDI, alturas/cores, transposição, layout
- `src/audio/player.ts`: relógio (o relógio do áudio é o mestre) e agendamento do guia
- `src/render/railway.ts`: pista em PixiJS, desenhada fora do React
- `src/state/store.ts`: estado (Zustand) e persistência
- `src/ui`: componentes React
