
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
- Cena Particle Dance 3D com formaÃ§Ãµes Galaxy, Sphere, Wave e Vortex.
- As cenas reutilizam o AnalyserNode existente e nÃ£o criam AudioContext por frame.

## Identidade visual
Projeto relacionado ao canal Respawn Records.
Estilo cyberpunk/synthwave, com cores neon azul, rosa e roxo.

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
