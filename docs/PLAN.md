# Otamaroll: visualizador/acompanhador de Otamatone (POC)

## Stack
- Vite + React + TypeScript; PixiJS v8 para a pista (loop fora do React); Zustand para estado
- Tone.js (áudio guia e relógio mestre), @tonejs/midi (importação), pitchy (detecção pelo mic)
- Persistência local: IndexedDB (músicas) e localStorage (perfis/calibração); sem backend na POC
- Acesso na rede via `vite --host`; pasta `/Users/jonathanpauluze/dev/otamaroll`
- Assumido: interface em pt-BR com i18n pronto para EN; Vitest para a lógica (MIDI, mapeamento, timing)

## Conceitos-chave
- Pista horizontal: braço à esquerda, notas vêm da direita; grave em cima, agudo embaixo
- Linhas nas notas naturais, sustenidos entre elas; cores do vídeo (C vermelho … B roxo), sustenido = cor da nota de baixo mais escura com rótulo "C#"
- Nomes em letras (C D E), opção Dó Ré Mi
- Modo Clássico (padrão): linear por semitom, enquadra a faixa da música
- Modo Espelho do braço: proporções reais calibradas (modelo de corda), escala fixa
- Ocultar notas não usadas (padrão ligado) nos dois modos
- Formato interno JSON (notas, BPM, compasso, offset, metadados, campo `audio` reservado)
- Importação MIDI: escolha de trilha, acordes reduzidos à nota mais aguda, aviso "Otamatone toca 1 nota por vez"
- Transposição automática para a faixa confortável do perfil + ajuste manual ±semitom/±oitava

## Perfis e calibração
- Perfis de fábrica Standard (MID G#3–D6) e Deluxe (MID D#3–B5), marcados "estimados"
- Chave LOW/MID/HIGH no perfil (padrão MID) desloca a faixa; posições valem para todas
- Calibração: mic mede faixa real, afinador + arrastar linhas em ≥3 âncoras, interpolação pelo modelo de corda; alternativa manual

## Entregas
1. POC: pista Clássica, importação MIDI, andamento 0,25–1,5x, zoom separado, loop A-B, contagem 1 compasso, áudio guia, acesso pela rede
2. Perfis, calibração, modo Espelho, ocultar notas não usadas
3. Mic: acerto/erro em tempo real, % final, modo "esperar a nota" (±40 cents, 80 ms, qualquer oitava por padrão), botão liga/desliga
4. Editor na própria pista (grade 1/4–1/16, BPM/compasso, export/import JSON) e timbre Otamatone sintetizado
5. Bundle `.otama` (zip: chart.json + backing opcional + capa)

## Publicação (depois)
- Fase (a): estático no Cloudflare Pages; domínio via Cloudflare Registrar/Porkbun; nome final e marca checados antes
- Fase (c): Supabase ou Cloudflare D1/R2 para charts de usuários, sem distribuir áudio protegido
