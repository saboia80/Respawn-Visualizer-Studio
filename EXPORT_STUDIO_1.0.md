# Export Studio 1.0

Implementação em 24/11/2026 no projeto `C:\Users\mathe\Desktop\respawn-visualizer-studio`.

## Auditoria e decisão

A rota `/export` usava o layout genérico de edição. O PNG re-renderizava 2D e parte das mídias, mas não compunha WebGL, Concert Stage nem todos os filtros CSS. O preview distribui a composição entre Canvas 2D, R3F/WebGL, DOM, SVG e CSS; capturar um desses canvases não captura o conjunto.

A solução 1.0 usa compositor Canvas dedicado, `captureStream`, MediaRecorder e um tap temporário `MediaStreamAudioDestinationNode` no analyser do player compartilhado. Não há outro player, AudioContext de playback, captura da tela, dependência nova ou alteração de IndexedDB v3, Snapshot v1 e backup RVS.

A cobertura é deliberadamente restrita e bloqueia perdas significativas. Não existe exportação parcial automática nem opção para ignorar bloqueios.

## Matriz de cobertura real

| Elemento | Preview existente | PNG existente | Vídeo 1.0 |
|---|---|---|---|
| Visualizers 2D | Canvas/FFT/RAF | Re-render 2D | `renderScene` compartilhado, Quality, sem guias de seleção |
| Partículas 2D | Buffers e orçamento conforme qualidade | Quality | Quality; direção e parâmetros preservados |
| 3D/WebGL/Bloom/órbita | R3F/Three + composer | Não compõe WebGL | Bloqueado antes de gravar |
| Background estático | Imagem DOM, cover/tint/parallax | Composição parcial | Imagem, cover/tint e escala final de parallax |
| Logo estático | Imagem DOM com halo | Sem equivalência total de CSS | Imagem/contain/halo, referência de enquadramento 840 px |
| Media Shapes estáticas | DOM, máscaras, transformações | Helper parcial | Imagens Clean, máscaras compartilhadas, fit, posição/tamanho/rotação, visibilidade, ordem e opacidade |
| Multi media.scale/opacity | Runtime por ID | Parcial | Mesmo runtime por ID; scale limitado a 4 como preview |
| Borda/glow/sombra/blur/blend/reação própria de Media Shapes | CSS/SVG/runtime | Parcial | Bloqueado quando ativo; não substituído pelo helper PNG |
| GIF, APNG e WebP animado | DOM animado | Frame | Bloqueado; APNG/WebP detectados no binário antes de gravar |
| Vídeos importados | DOM mudo/sincronizado | Frame | Bloqueado nesta versão |
| Concept Art / Elements / Concert Stage | Canvas procedural + CSS | Omitido/parcial | Rotas bloqueadas; não são convertidas silenciosamente em Create |
| Glow em visualizers/partículas 2D | Renderer/runtime | Incluído parcialmente | Mesmo renderer e runtime de automação |
| Multi/roteamento/markers/BPM | `useAudioResponse`, playhead/FFT | Estado do instante | Mesmo motor, analyser e relógio musical; sem segunda avaliação temporal |
| Brightness de composição | Filtro do palco | Omitido | Filtro composto explicitamente; halos externos ao quadro são recortados |
| Reflection / Camera Move | Pseudo-elemento/transform CSS | Sem equivalência integral | Bloqueados quando visíveis/ativos |
| Neon | Renderer + brightness CSS | Parcial | Renderer + brightness correspondente |

Código existente foi inspecionado para toda a matriz. A evidência de arquivo final cobre fundo, logo, circle Media Shape, opacity por evento, visualizer spectrum-bars, partículas, uma composição com Glow por objeto habilitado e automação custom. As asserções no arquivo isolam FFT e opacity por ID; não existe comparação A/B exclusiva do halo codificado com Glow desligado nesta suíte. Não significa validação visual exaustiva de todos os tipos, máscaras, cores, fits ou combinações. Outras máscaras usam os mesmos paths do projeto; a paridade pixel a pixel de todos os casos permanece para validação manual.

## Uso

1. Abra um projeto Create com áudio válido e volume audível.
2. Abra Export na sidebar e leia Coverage check. Corrija os bloqueios no editor: por exemplo, desative Reflection e Camera Move quando indicados. A exportação não modifica esses parâmetros por você.
3. Configure nome, codec, 720p/1080p, FPS solicitado, bitrate, início e fim em segundos.
4. Clique Exportar vídeo e mantenha a aba visível. O processo demora aproximadamente a duração do trecho.
5. Aguarde finalização/verificação. Só então são exibidos preview reproduzível e download `.webm`.

Mudar de rota pede confirmação e cancela a gravação. Fechar/recarregar apresenta aviso nativo; `pagehide`, alteração do projeto/fonte, pausa/seek externo, aba oculta e erros interrompem o processo. Cancelar descarta o arquivo parcial e libera os recursos.

## Formatos, áudio, relógio e qualidade

WebM VP9+Opus e VP8+Opus aparecem conforme `MediaRecorder.isTypeSupported`. MP4 fica desabilitado: não há encoder/muxer MP4 validado nesta versão. Nunca se troca apenas a extensão.

O áudio exportado usa o volume atual do player; mute/volume zero bloqueiam gravação. O tap não acrescenta conexão audível ao destino principal. Durante a gravação, playbackRate=1 e loop=false. Reproduzir o preview do resultado pausa o player do projeto para evitar duas fontes audíveis. Ao terminar/cancelar, são restaurados posição, velocidade, loop e estado pausado/reproduzindo quando a fonte ainda for a mesma. Se outra fonte for carregada, ela não recebe a posição do projeto anterior. Política de autoplay pode impedir retomar playback após navegação.

O progresso vem de `audio.currentTime`. Frames usam o playhead e FFT do playback. Um scheduler de exportação entrega os frames e chama o mesmo motor de reatividade; o RAF do preview não avalia esse motor em paralelo na rota Export. O cache de FFT ganha uma época explícita por frame exportado, evitando congelar o sinal quando document.timeline/RAF são limitados pelo navegador. Queda de FPS não acelera áudio. Glow/Multi continuam no hook existente. A interface futura `renderFrame(timeSeconds,width,height)` está separada; não é renderização offline determinística: FFT, RAF, buffers internos e algumas cores ainda dependem do playback/tempo real. A fase inicial de partículas pode diferir do preview que já estava rodando.

Saída 1280×720 ou 1920×1080, independente da preferência Performance/Balanced/Quality. Pedidos de 24/30/60 FPS são alvos. A UI informa frames enviados/FPS medidos no compositor, e avisa que a cadência codificada pode diferir. Não é uma promessa de CFR. Bitrate de vídeo 4/8/12 Mbps; áudio solicita 192 kbps; MediaRecorder decide o resultado efetivo.

Enquadramento 16:9, zoom Create preservado. Medidas DOM em pixels (logo/halo) usam referência de palco de 840 px. Transientes CSS, moldura da interface, alças/seleção e halos fora dos limites do vídeo não são conteúdo capturado. O fundo radial/tint é desenhado no compositor, sem screenshot da interface.

## Recursos e limites

Um export por vez, inclusive guard no módulo de gravação. Primeiro frame entregue enquanto o encoder inicia: aguardar `start` antes de alimentar frames causava espera no Chromium e foi corrigido. O compositor é o único loop visual de exportação; renderers normais de preview/energia ficam suspensos nessa rota. O timer apenas consulta o relógio de áudio: não simula tempo, não acelera playback nem tenta recuperar frames perdidos. O hook compartilhado de áudio continua ativo por um alvo conectado fora da tela, sem renderizar outra cena.

Trechos de 0,5 a 600 s; estimativa máxima de 240 MiB; interrupção efetiva acima de 256 MiB de chunks. Imagens limitadas a 64 MiB de arquivos e 40 megapixels decodificados no total. Os chunks ficam em memória até o Blob final. Object URLs, buffers auxiliares, listeners, timers, RAF, tracks e tap são liberados em sucesso/erro/cancelamento/desmontagem. Um encoder que não encerra é limitado por timeout; exportação não fica presa indefinidamente.

Saídas não são gravadas automaticamente na Library/localStorage. A importação/abertura de projetos em andamento bloqueia exportação. Autosave é aguardado antes de iniciar; falha de persistência impede o início.

## Arquivos

Criados: `src/export/coverage.ts`, `src/export/compositor.ts`, `src/export/recorder.ts`, `src/components/ExportStudio.tsx`, `src/export.css`, `tests/export.test.mjs`, `tests/export.fixture.ts`, `tests/export.e2e.mjs`, `tests/export.webm.mjs`, `tests/export.production.mjs`, este documento.

Modificados também: `src/audioSampling.ts` (época de amostragem por frame exportado) e `src/useAudioResponse.ts` (ponte para atualizar o mesmo motor, sem duplicá-lo). Modificados: `src/App.tsx` (acesso controlado ao grafo existente e suspensão de preview), `src/components/AppShell.tsx` (rota e guarda de navegação), `src/components/GlowAutomationPanel.tsx` e `src/components/MultiReactivityPanel.tsx` (avisos de exportação atualizados). Testes antigos `isolation.e2e.mjs`, `targeted.e2e.mjs`, `routing.e2e.mjs`, `multi.e2e.mjs`, `library.migration.mjs`: somente seletores de botões atualizados para os rótulos que já existiam na interface, incluindo ícone ＋, Duplicate/Delete e Add Circle.

## Validação

Resultados: build/TypeScript aprovados; 7 scripts unitários aprovados; 17 suítes de regressão existentes aprovadas; suíte nova de exportação e teste do bundle de produção aprovados. git diff --check sem erros de whitespace. Build ainda avisa sobre o chunk grande da arquitetura existente (aproximadamente 1,48 MB minificado / 411 kB gzip); não houve divisão de bundles nesta tarefa.

| Saída | FPS solicitado | Codec | Blocks de vídeo | FPS efetivo por timestamps | Áudio decodificado | Primeiro pulso (esperado 0,500 s) | Bytes |
|---|---|---|---|---|---|---|---|
| 720p | 30 | V_VP9 + Opus | 91 | 29.86 | 3.000 s | 0.505 s | 632645 |
| 1080p | 24 | V_VP9 + Opus | 74 | 24.07 | 3.000 s | 0.505 s | 615867 |
| 720p | 60 | V_VP8 + Opus | 180 | 59.47 | 3.000 s | 0.505 s | 1373887 |

Os FPS são medições dos arquivos específicos, incluindo frames de fronteira, não garantia de CFR. Foram decodificados frames em 0,2 / 0,6 / 1,2 / 1,6 s, confirmando fundo azul, logo, máscara circle, partículas brancas, spectrum-bars e resposta por marcador/FFT em dois pulsos. O áudio tem 2 canais / 48 kHz, RMS não silencioso no pulso e silêncio no trecho esperado. Os testes comparam timestamps iniciais/finais de áudio e vídeo com tolerâncias de captura em tempo real, além do início do pulso; não provam sincronismo de amostra nem paridade visual de todo o catálogo.

No bundle compilado, pelo fluxo normal da UI Create (importar WAV, adicionar Spectrum Bars, ajustar efeitos, ir a Export), foi baixado production-export.webm: 1280×720, áudio decodificado de 1.980 s para trecho solicitado de 2 s, RMS 0.345, vídeo VP9 e áudio Opus. Cancelamento com AudioContext.resume atrasado passou. Um perfil limpo foi usado para testar o primeiro export com player/GPU frios. O aquecimento do canvas ocorre antes de iniciar o encoder; na finalização, o track temporário de áudio termina na fronteira selecionada e o último frame é drenado antes de encerrar o vídeo.

Também aprovados: cancelamento durante gravação, navegação recusada/confirmada, restauração de player pausado e em reprodução, fim natural do arquivo, preview do resultado pausando o player compartilhado para evitar áudio sobreposto, erro de codec, falha de construção de encoder, counters de recordings/tracks/taps zerados, snapshot sem alterações, pausa e descarregamento explícitos do vídeo de saída ao sair da rota, round-trip RVS com remapeamento coerente das mídias, um único AudioContext de playback e um único HTMLAudioElement compartilhado. Casos bloqueados na UI: 3d, concert, elements, gif, video, effects, missing. Uma mídia foi removida e restaurada somente no banco do perfil sintético para verificar erro de leitura. Layout foi verificado em 390 px e desktop, com screenshots.

Regressões existentes: isolation.e2e.mjs, targeted.e2e.mjs, routing.e2e.mjs, multi.e2e.mjs, multi.visual.mjs, glow2.e2e.mjs, audio101.e2e.mjs, audio.e2e.mjs, library.e2e.mjs, library12.e2e.mjs, library.migration.mjs, library12.migration.mjs, performance.e2e.mjs, particles.e2e.mjs, glow.visual.mjs, glow.e2e.mjs, glow2.visual.mjs.

Comandos unitários: node --experimental-strip-types tests/{export,audio,glow2,multi,routing,targeted,isolation}.test.mjs (executados individualmente). Navegador: node tests/export.e2e.mjs <diretório> com Vite 5198 e Chrome CDP isolado; node tests/export.production.mjs <diretório> com vite preview 5199. O runner e logs das 17 regressões estão em work/export/regressions no workspace do chat. npm run build inclui tsc -b. Nenhum banco real do usuário foi apagado.

Evidências: C:\Users\mathe\Documents\Codex\2026-11-20\voc-um-desenvolvedor-s-nior-react-4\outputs\export (export-evidence.json, production-evidence.json, quatro WebMs, screenshots). As fontes WAV/imagens sintéticas existem apenas nos testes; a funcionalidade usa dados reais da Library. Testes manuais com músicas do usuário, fullscreen físico, outros navegadores e exportações longas continuam pendentes.

FFmpeg/FFprobe não estavam no PATH nem no local consultado de ferramentas. Não foram instalados. A validação usa decodificação nativa de frames de vídeo, `OfflineAudioContext.decodeAudioData` para o áudio exportado e inspeção EBML de tracks/codecs/dimensões/timestamps/blocks. O parser de teste cobre o WebM emitido pelo Chromium, inclusive clusters de tamanho desconhecido; não é um validador geral de conformidade.

O caminho inicial baseado em RAF apresentou interrupção dos frames sob throttling, embora o áudio continuasse. Foi substituído por scheduler ligado ao playhead, atualização explícita do mesmo motor e amostragem por frame independente de document.timeline. A suíte foi reforçada para verificar um segundo pulso em frames posteriores. A cadência continua sujeita a CPU/GPU/encoder e políticas do navegador; não se promete CFR. Os cerca de 90 FPS anteriores em fullscreen/Balanced foram relatados pelo usuário, e não são benchmark desta exportação. Não foi medido um novo benchmark de FPS interativo do editor.

## Plano manual e evolução 1.1

- Comparar Create 2D com áudio conhecido, partículas, Glow manual/custom/grid/beat/drop/frequency e múltiplos roteamentos; exportar 720p/1080p e verificar início/meio/fim em player externo.
- Comparar imagens de fundo/logo e shapes Clean: cada máscara, cover/contain/fill, transparência, rotação, zoom, ordem e visibilidade.
- Confirmar bloqueios para 3D, Concept Art/Elements, GIF/APNG/WebP animado, vídeo importado, Reflection/Camera Move e efeitos próprios de mídia. Não há arquivo completo desses recursos nesta versão.
- Testar trechos mais longos, limite de memória, encoder indisponível, pausa externa, cancelamento na preparação/gravação/finalização, troca de aba/rota e restauração. Validação manual em desktop/fullscreen real e músicas do usuário continua pendente; perfis de teste nunca acessam seu IndexedDB real.
- 1.1: extrair adaptadores renderizáveis de Concert Stage e WebGL com câmera/Bloom/recursos próprios, compositor temporal para vídeos/GIFs, equivalência de filtros/máscaras, muxer/encoder MP4 testado, escrita incremental para reduzir memória e pipeline offline com tempo/FFT determinísticos. Exigir testes de pixels e áudio do arquivo final para cada adaptador antes de retirar seu bloqueio.

