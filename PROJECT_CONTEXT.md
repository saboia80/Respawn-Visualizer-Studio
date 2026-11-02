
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
- Ajustes de paleta, nitidez da poeira, altura das montanhas, sensibilidade do áudio, velocidade de deslocamento e visibilidade da poeira.

## Funcionalidades da versão 1
- Importar arquivos de áudio
- Importar imagem ou vídeo de fundo
- Preencher a área de visualização com o fundo escolhido
- Visualizador circular reativo a graves, médios e agudos
- Controles de cores, intensidade e sensibilidade
- Reprodução, pausa e barra de progresso
- Pré-visualização em tela cheia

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
