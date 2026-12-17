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

O microfone (afinador da calibração) só funciona em HTTPS fora do localhost. No celular/tablet use:

```bash
npm run dev:https   # certificado autoassinado: aceite o aviso do navegador uma vez
```

## Entrega 1 (POC)

- Pista no modo Clássico (espaçamento igual por semitom, enquadrada na faixa da música), em PixiJS
- Importar MIDI (`.mid`): escolha de trilha, acordes reduzidos à nota mais aguda, com aviso
- Transposição automática para a faixa confortável (Standard, MID: G#3 + 18 semitons) e ajuste manual ±½ / ±8ª
- Andamento 25–150% (duplo clique volta a 100%) e zoom horizontal separado
- Loop A-B, contagem de 1 compasso, áudio guia (Tone.js) com volume e mudo
- Nomes C D E ou Dó Ré Mi; configurações e última música salvas no navegador
- Atalhos: espaço (tocar/pausar), ←/→ (±2 s), A/B (loop), Esc (limpar loop)

## Entrega 2

- Perfis Standard (MID F3–A5) e Deluxe (MID F3–E6), com faixas por chave LOW/MID/HIGH; duplicar, renomear, restaurar
- Calibração: afinador pelo microfone, faixa real (mais grave / mais aguda), faixa confortável
- Posições: arraste qualquer linha do braço; as pontas da faixa ficam fixas e o resto segue o modelo de corda
- Visual "Calibrado": distâncias entre as notas iguais às do braço calibrado (agudos mais juntos), enquadrado na faixa da música; notas fora da faixa do instrumento com borda vermelha
- No celular, as configurações abrem num painel inferior (⚙); embaixo ficam só voltar, tocar e a barra de tempo
- "Só usadas": mostra apenas as linhas das notas da música, sem mudar as posições

## Estrutura

- `src/core`: formato interno (`Chart`), importação MIDI, alturas/cores, transposição, layouts, perfis e modelo de corda (`stemModel.ts`)
- `src/audio/player.ts`: relógio (o relógio do áudio é o mestre) e agendamento do guia
- `src/audio/micPitch.ts`: detecção de altura pelo microfone (pitchy)
- `src/render/railway.ts`: pista em PixiJS, desenhada fora do React
- `src/state/store.ts`: estado (Zustand) e persistência
- `src/ui`: componentes React
