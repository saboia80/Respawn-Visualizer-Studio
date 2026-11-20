
# Respawn Visualizer Studio

## Objetivo
Desenvolver uma aplicação web para criar vídeos musicais com visualizadores de áudio reativos.

## Tecnologias
- Three.js
- React Three Fiber
- React Three Drei
- Postprocessing/Bloom
- React
- TypeScript
- Vite
- Web Audio API
- Canvas API
- FFmpeg (etapa futura)

## Estado atual da arquitetura 3D
- Cena Neon Equalizer Rings 3D integrada ao preview.
- Os visualizers 3D podem ser reposicionados no preview por controles Position X e Position Y, com posição central (50/50) como padrão e botão para restaurar essa posição; o movimento é aplicado ao grupo 3D, sem deslocar o canvas nem o fundo.
- Cena Particle Dance 3D com formaÃ§Ãµes Galaxy, Sphere, Wave e Vortex; Vortex usa um funil de partÃ­culas reativo ao Ã¡udio, com paletas, sensibilidade, intensidade do funil, tamanho e nitidez ajustÃ¡veis.
- FormaÃ§Ã£o Wave com oceano de partÃ­culas reativo ao Ã¡udio e controles de paleta, sensibilidade, intensidade das ondas, tamanho e nitidez.
- Galaxy, Sphere e Wave permanecem preparados na cena; a seleção alterna visibilidade e animação para evitar reconstruir buffers durante a troca de formação.
- O EffectComposer de Bloom fica fora do grupo transformado de partículas, para que o pipeline de renderização permaneça estável durante as trocas de formação.
- As cenas reutilizam o AnalyserNode existente e nÃ£o criam AudioContext por frame.

## Identidade visual
Projeto relacionado ao canal Respawn Records.
Estilo cyberpunk/synthwave, com cores neon azul, rosa e roxo.

## Particle Dance 3D — Galaxy
- Espiral de até 45.000 partículas com quatro braços, raio 7 e gradiente rosa-ciano.
- Reatividade por bandas de frequência: graves expandem a galáxia, médios afetam rotação e ondulação vertical, e agudos adicionam turbulência.
- Sensibilidade ajustável e órbita da câmera por arraste; a cena reutiliza o `AnalyserNode` existente.

## Particle Dance 3D — Sphere
- Esfera de até 32.000 partículas com distribuição Fibonacci, ondulação reativa ao áudio e até 4.000 partículas em anéis orbitais.
- Quatro paletas, sensibilidade, força das ondas, tamanho e nitidez ajustáveis; os anéis podem ser ocultados.
- Órbita da câmera por arraste e reatividade usando o `AnalyserNode` existente.

## Neon Equalizer Rings 3D
- Câmera com órbita por arraste no preview, sem zoom ou deslocamento lateral, seguindo o padrão das formações do Particle Dance 3D.
- Ajustes próprios de paleta (cósmica, cyberpunk, esmeralda e solar), nitidez pixelada, altura dos anéis, tamanho das partículas, sensibilidade do áudio, velocidade de rotação e visibilidade dos anéis.

## Neon Terrain 3D
- Terreno synthwave com montanhas laterais, sol retrô e poeira estelar reativos ao áudio.
- Quando há uma imagem ou vídeo de fundo carregado, o Neon Terrain mantém o fundo do Canvas 3D transparente para exibir a mídia atrás do terreno.
- Ajustes de paleta, nitidez da poeira, altura das montanhas, sensibilidade do áudio, velocidade de deslocamento e visibilidade da poeira.

## Funcionalidades da versão 1
- Importar arquivos de áudio
- Importar imagem ou vídeo de fundo
- Preencher a área de visualização com o fundo escolhido
- Visualizador circular reativo a graves, médios e agudos
- Controles de cores, intensidade e sensibilidade
- Reprodução, pausa e barra de progresso
- Pré-visualização em tela cheia

## Concept Art Mode — Concert Stage
- Concert Stage renderizado em Canvas 2D com `requestAnimationFrame` e `ResizeObserver`; a animação é suspensa fora da aba.
- O `AnalyserNode` existente separa graves, médios e agudos com suavização e detecção de transientes; indicadores mostram estado sem sinal até o áudio estar tocando.
- Efeitos independentes: feixes volumétricos de laser em perspectiva sem linha transversal animada, fumaça procedural com seleção de lado esquerdo/direito/ambos, flashes de batida e partículas de fogo, com ativação, cor, intensidade e velocidade configuráveis.
- Anel reativo reutiliza o desenho do Circular Spectrum 2D (círculo-base e barras radiais), com espectro espelhado pelo eixo vertical para manter a mesma resposta musical nos lados esquerdo e direito; posição X/Y, escala e espessura são ajustáveis, e as barras reativas e o glow acompanham proporcionalmente o tamanho do palco.
- Scene Asset pode reagir ao áudio com intensidade configurável; o fundo pulsa em escala, brilho e saturação usando o sinal suavizado do analisador já existente.
- O preview da rota Elements usa o mesmo Concert Stage e compartilha as configurações de efeitos, anel e reatividade do Scene Asset com Concept Art; as Media Shapes permanecem editáveis sobre o visualizer.
- O preview do Concept Stage possui controle para entrar em tela cheia, que some enquanto o preview está ampliado; a saída é feita pela tecla Esc.
- Create, Concept Art e Elements compartilham os mesmos elementos 2D, cena 3D e estado de ativação. Apenas o preview da rota ativa é montado e os loops de desenho são reconectados ao palco ao navegar; as rotas reutilizam o componente de preview com palco 16:9, ações, tela cheia e transporte compartilhados.
- O zoom de arraste do preview transforma a composição visual como um conjunto, mantendo background e moldura fixos; no Concept Art, usa o centro do anel reativo como ponto de origem quando ele está ativo.
- O canvas de efeitos do Concert Stage permanece visível e em primeiro plano sobre o visualizer 3D; as regras de visibilidade do canvas 2D padrão não ocultam Ring composition, lasers, smoke, beat flashes ou stage fire.
- A tela de preview do Create permanece montada, embora oculta durante o Concept Art, para preservar os canvases e efeitos 2D ao navegar; o áudio também permanece conectado ao `MediaElementAudioSourceNode`.

## Navegação
- Rotas internas: `/create`, `/concept-art`, `/presets`, `/library`, `/elements`, `/audio`, `/export`, `/settings` e `/help`.
- A navegação atualiza o endereço sem recarregar a aplicação e suporta carregamento direto de rotas e histórico voltar/avançar do navegador.

## Media Shapes 1.0
- A seção Elements oferece camadas de Circle, Rectangle, Rounded Rectangle, Ellipse, Triangle e Hexagon, preenchidas com PNG/JPG/WebP, GIF ou MP4/WebM.
- Imagens e vídeos são armazenados no IndexedDB; as propriedades das camadas e suas coordenadas normalizadas são armazenadas no `localStorage` do navegador. Referências quebradas podem ser reconectadas pelo inspector.
- As camadas incluem máscara, arraste, alças de redimensionamento e rotação, bloqueio, visibilidade, ordem, opacidade, ajuste de mídia, borda, glow, sombra, blur, blend mode e controles de reação ao `AnalyserNode` existente.
- Em Elements, o workspace organiza seleção de forma e Layers à esquerda, preview ao centro e Media Properties à direita; as colunas laterais preservam largura mínima e as ações das camadas ficam em uma segunda linha para não comprimir os nomes. Em telas menores, os painéis são empilhados.
- Clicar em uma área vazia do preview ou do Concept Art Stage limpa a seleção da camada; cliques no próprio shape e nas alças de transformação preservam a seleção.
- Preview e Concept Art usam regras compartilhadas de escala para palcos 16:9, limitados a 840 px e ao espaço disponível no layout; no fullscreen, ambos centralizam o maior palco 16:9 que cabe na tela, sem alterar as coordenadas da composição.
- Ao focar a área vazia do preview Create/Elements/Concept Art, a barra de espaço alterna play/pause; o atalho não interfere em campos de edição ou quando uma camada Media Shape está selecionada.
- GIFs permanecem animados no preview. Vídeos são sempre mudos e podem sincronizar, pausar, repetir e ajustar velocidade/offset em relação à reprodução principal.
- As camadas também podem ser editadas sobre o Concept Art Stage. A exportação atual é PNG estático e captura apenas o frame corrente de GIF/vídeo; não há exportação de animação. Configurações são associadas aos projetos da Library; e o pipeline de exportação WebGL/3D não foi alterado.

## Próximas funcionalidades
- Importação de logo
- Presets de visualizadores
- Exportação MP4
- Resoluções 1080p e 4K
- Formatos 16:9, 9:16 e 1:1

## Música de referência
Better Alone, remix de Bye Baby Bye.

## Regras de desenvolvimento
- Preservar as funcionalidades existentes
- Evitar reescrever o projeto sem necessidade
- Usar TypeScript com tipagem adequada
- Explicar mudanças importantes
- Executar verificações de compilação quando possível


## Library 1.2
- Projetos/snapshots versionados e blobs no IndexedDB; banco v3 adiciona apenas o cache de miniaturas, sem remover os stores v1/v2.
- Create, Concept Art e Elements compartilham o snapshot real, com autosave de 650 ms, validação antes da gravação e proteção por revisão e geração da sessão.
- Storage informa contagens, payload de mídias e estimativas da origem via navigator.storage.estimate(), com fallback explícito.
- Miniaturas WebP até 320×180 / 128 KiB são geradas de imagens existentes e compartilhadas por ID de mídia. Decodificação sequencial, cache e fallback não interferem no editor.
- Limpeza manual e transacional mantém referências de todos os projetos, editor e camadas legadas; importações das últimas 24 horas são preservadas. Referências ilegíveis interrompem a limpeza.
- Mídias ausentes são identificadas na Library; abrir falha sem substituir o editor atual. Um backup completo pode ser restaurado como novo projeto.
- Consulte LIBRARY_1.2.md para testes, validação manual e limitações.
