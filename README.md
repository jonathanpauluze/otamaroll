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

- Pista em PixiJS (na entrega 1, com espaçamento igual por semitom; desde a entrega 3 a pista segue o braço calibrado)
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
- A pista é um espelho do braço calibrado: mostra o braço inteiro como na calibração, com os agudos mais juntos, e cada altura da tela é a posição do dedo. Notas fora da faixa do instrumento ganham borda vermelha. O antigo visual "Clássico", com espaçamento igual, foi removido porque induzia ao erro.
- "Restaurar padrão", ao lado de Calibrar, aparece quando o perfil foi calibrado e volta faixas e posições para o padrão de fábrica do modelo (pede confirmação)
- No celular, as configurações abrem num painel inferior (⚙); embaixo ficam só voltar, tocar e a barra de tempo
- "Só usadas": mostra apenas as linhas das notas da música, sem mudar as posições

## Entrega 3

- Botão 🎤 fixo embaixo: o app ouve o Otamatone e avalia cada nota (acerto = tom certo por ~80 ms, ±40¢ por padrão)
- Na pista: contorno verde nas notas acertadas, notas perdidas apagadas, anel no braço mostrando a nota ouvida (verde quando bate)
- Placar ao vivo (%, acertos, sequência) e resultado no fim da música; notas puladas com a barra não contam
- "Esperar a nota": a pista para em cada nota até você tocá-la
- "Qualquer oitava" (padrão) ou "Oitava exata", tolerância 15–100¢
- O guia fica mudo com o microfone ligado (o mic o ouviria); "Guia com mic" liga de novo, para quem usa fones

## Entrega 4

- Editor na própria pista ("Editar"): clique cria a nota na célula da grade, arrastar move, a borda direita muda a duração, botão direito ou Delete apaga, ↑/↓ muda a altura da nota selecionada, roda do mouse rola
- Grade 1/4, 1/8 e 1/16; título, artista, BPM (as notas ficam nos mesmos tempos) e compasso; desfazer/refazer (Ctrl/⌘+Z, Shift+Ctrl/⌘+Z)
- A música continua monofônica: uma nota nova substitui o que ela cobre
- "Nova" começa uma música vazia; "Exportar" baixa um `.json`, que se abre de novo em "Abrir" (MIDI ou JSON)
- Ajustes num painel lateral (⚙), em seções (Otamatone, Prática, Som, Microfone, Exibição), que empurra a pista em vez de cobri-la e lembra se ficou aberto; na barra de baixo ficam só voltar, tocar, tempo, andamento, 🎤 e ⚙. No celular o painel continua sendo a gaveta de baixo
- Timbre do guia "Otamatone", ajustado a uma gravação real (harmônicos de 7 notas, erro médio de ~4 dB): fonte áspera passando por um "alto-falante minúsculo" (corte abaixo de ~475 Hz, corpo em ~1 kHz, ressonância em ~3,85 kHz), notas que crescem em ~80 ms, sem vibrato nem deslize; "Simples" é o som antigo; "▶ Ouvir" em Ajustes → Som toca um trecho de teste

## Polimento

- Ícones do pacote [Lucide](https://lucide.dev) (lucide-react) no lugar dos emojis e símbolos
- Tema claro, escuro ou do sistema (Ajustes → Aparência), inclusive na pista; cores tiradas do próprio instrumento (braço preto, cabeça branca)
- Idioma português ou inglês (Ajustes → Aparência); começa pelo idioma do navegador
- Logo: colcheia com rosto inspirada no instrumento (bandeira no topo, faixas com cores das notas dentro da haste); a cabeça faz o "O" de "tama**roll**". Arquivos em `public/logo.svg`, `public/logo-dark.svg` e `public/favicon.svg` (o ícone da aba segue o tema do sistema)
- "Músicas" substitui o botão Demo: lista de melodias simples em domínio público (Ode à Alegria, Brilha brilha estrelinha, Mary Had a Little Lamb, Frère Jacques, Parabéns pra você, London Bridge, Old MacDonald, Jingle Bells, Noite Feliz), escritas em `src/core/songs.ts`

## Estrutura

- `src/core`: formato interno (`Chart`), importação MIDI, alturas/cores, transposição, layouts, perfis e modelo de corda (`stemModel.ts`)
- `src/audio/player.ts`: relógio (o relógio do áudio é o mestre) e agendamento do guia
- `src/audio/micPitch.ts`: detecção de altura pelo microfone (pitchy)
- `src/core/scoring.ts`: avaliação das notas (acerto, erro, pulada, modo esperar)
- `src/core/editor.ts`: edição de notas (grade, monofonia, BPM, JSON, desfazer)
- `src/editor/editorInput.ts`: mouse/toque e teclado do editor na pista
- `src/audio/timbre.ts`: timbres do guia
- `src/practice`: controlador da prática com microfone, ligado ao store
- `src/render/railway.ts`: pista em PixiJS, desenhada fora do React
- `src/state/store.ts`: estado (Zustand) e persistência
- `src/ui`: componentes React
