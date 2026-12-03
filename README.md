# LEXUS — Web Build 1.5.0

FPS futurista de navegador, feito com HTML, CSS, JavaScript e Three.js via CDN.

## Publicar no GitHub Pages
1. Crie um repositório público chamado `nexus-go`.
2. Envie `index.html`, `style.css`, `game.js` e `README.md` para a raiz do repositório.
3. Abra **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**.
5. Selecione `main` e `/ (root)`, salve e aguarde a publicação.

## Jogar
Abra o endereço do GitHub Pages, escolha o modo e clique em iniciar. Clique em **ENTRAR NA ARENA** para capturar o mouse. Requer mouse e teclado (não há controles de toque).

### Controles
- WASD: movimentar
- Mouse: mirar
- Clique esquerdo: disparar (segure para rifles e SMGs)
- Botão direito: mirar com a arma (luneta nas snipers)
- Shift: correr
- Espaço: pular
- C: deslizar (precisa estar no chão e em movimento)
- R: recarregar
- Q ou roda do mouse: trocar entre primária, secundária e corpo a corpo
- 1, 2, 3: ativar cartas equipadas
- Esc ou P: pausar

## Conteúdo
- Arena 3D fechada, com colisão contra paredes e caixas; com as cartas de salto mais fortes dá para subir nas caixas.
- **Team Deathmatch 5 vs 5**: você e 4 aliados (azul) contra 5 hostis (vermelho). Vence quem fizer 40 pontos primeiro ou estiver na frente após 5 minutos.
- **Treinamento**: 7 alvos que não revidam e reaparecem em 2 segundos.
- Bots com linha de visão (não atiram através de paredes), escolha de alvo, movimentação lateral em combate, desvio de obstáculos e separação entre si.
- Vida, escudo com regeneração, eliminação, retorno em 5 segundos e 1,5 s de proteção ao reaparecer.
- 25 armas em 6 classes com comportamento próprio: automáticas, semiautomáticas, espingardas com 8 projéteis, snipers com luneta, queda de dano por distância, dispersão (menor mirando, maior correndo/no ar) e headshots.
- Modelo 3D de arma por classe, clarão de disparo, rastro dos tiros, faíscas de impacto, recuo, balanço ao andar.
- Indicador de direção do dano, hitmarker (branco, amarelo em headshot, vermelho em eliminação) e kill feed.
- 20 cartas temporárias; até 3 equipadas. A recarga começa quando o efeito termina, e o HUD mostra estado e contagem.
- Economia: 100 NC por eliminação, +25 por headshot, +300 por vitória (10 NC por alvo no treino).
- Perfil salvo no navegador (localStorage): créditos, armas, cartas, equipamento, apelido e estatísticas.

## Mudanças desde a 1.0.0
- Corrigido: munição era recarregada a cada tecla pressionada.
- Corrigido: jogador e bots atravessavam paredes; tiros atravessavam paredes.
- Corrigido: cartas lendárias ficavam praticamente sempre ativas; HUD das cartas sempre "VAZIO".
- Corrigido: tiro automático, espingarda com um único projétil, controle do jogador durante a morte, slide infinito, bots nascendo dentro de caixas ou sobre o jogador.
- Corrigido: mensagens no menu (ex.: "créditos insuficientes") não apareciam.
- Corrigido: sombras cortadas (a câmera de sombra cobria só o centro do mapa).
- Corrigido: temporizadores das cartas continuavam correndo durante a pausa.
- Arma equipada e apelido agora são salvos; apelido é exibido com segurança (sem `innerHTML`).
- Preços rebalanceados (armas 1.500–7.800 NC, cartas 2.000–16.000 NC).

## Limitações conhecidas
Build de navegador single-player. Não há multiplayer online, matchmaking, servidor, anti-cheat, áudio, animações de personagem, mapa final Nexus Facility, missões, passe de batalha ou loja de cosméticos. Os bots não pulam nem sobem em caixas. O jogo depende de conexão para carregar Three.js e as fontes.


## 1.2.0 — novidades
- **Mapa de guerra** com 10 casas (grandes, médias e pequenas) que dá para entrar; interior vazio por enquanto. Janelas de vidro.
- **Personagens 3D articulados** (uniforme camuflado/liso, colete, mochila, botas, cabelo, capacete/boné/bandana), com marcação de equipe, caminhada animada e corpo que cai ao morrer.
- **Balística**: a bala sai do projétil, perde velocidade com a distância, cai pela gravidade e o dano diminui. Vidraças quebram (a bala atravessa mais fraca), lâmpadas viram cacos de vidro, tiros deixam marcas nas paredes.
- **Som** (sintetizado, sem arquivos): tiros com **eco em locais fechados**, passos seus e dos bots.
- **Dificuldades**: Iniciante (nem corre), Fácil (corre), Intermediário (tiro fatal), Difícil (usa cartas: impulso e cura), Intenso (reflexo e mira de pro player).
- HUD estilo CS: radar, mira dinâmica, placar (TAB), lanterna (F), killfeed com arma.
- Ajustes (AJUSTES): exposição, qualidade, sensibilidade.

Observação: o modo online (P2P) ainda não está nesta versão.


## 1.3.0
- Jogo renomeado para **LEXUS**, com tema roxo. Moeda agora é LC (Lexus Credits). O progresso salvo é mantido.
- Minimapa corrigido (tamanho e posição).
- Cada casa tem a própria lâmpada: atirar numa luz apaga só aquela área.
- Ajustes (menu e pausa): sensibilidade, assistência de mira (desligada/leve/forte/aimbot), volume, FOV, brilho e qualidade.
- Gráficos: céu com lua e brilho, noite mais legível, vinheta, cenário de guerra (sacos de areia, barris com fogo, barreiras, carcaças, entulho).

## 1.4.0
- 3 mapas com sorteio no menu: Vila em Guerra, Pátio Industrial e Cidade em Ruínas.
- Nome azul sobre os aliados (aparece mesmo atrás de paredes).
- Gráficos: halo de luz nas lâmpadas, poeira no ar, correção de cor (qualidade alta) e atmosfera própria em cada mapa.

## 1.5.0
- Ilustração de cada arma na loja (Arsenal) e no canto inferior direito durante a partida.

## 1.6.0 — Suporte a celular (touch)
- Joystick à esquerda: mover (empurre até a borda para correr). Arraste a direita da tela: olhar.
- Botões: FOGO, MIRA (liga/desliga), PULAR, RECARR., DESLIZ., TROCAR, LANT., PLACAR, II (pausa). Toque nas cartas para ativá-las.
- Primeira vez no celular: qualidade "baixa" e mira assistida leve. Gire o aparelho para horizontal.

## 1.9.0 — Ciclo dia/noite, duração da partida e gráficos
- **Duração da partida:** 3, 5, 7 ou 10 minutos (menu). A pontuação para vencer é proporcional: 24 / 40 / 56 / 80 eliminações.
- **Horário inicial:** sorteio, amanhecer, dia, entardecer ou noite. A partida inteira percorre as 24 h do dia: o sol nasce e se põe, a lua e as estrelas aparecem, a névoa e as cores mudam. O relógio do jogo fica no topo, ao lado do cronômetro.
- **Lâmpadas:** acendem ao entardecer e apagam de dia (as de dentro de construções ficam meio acesas). Lâmpada quebrada continua quebrada.
- **Gráficos (qualidade ALTA):** céu procedural com sol, lua, estrelas e nuvens; reflexos nos metais e vidros; antisserrilhado MSAA 4x também com bloom; vinheta, grão de filme e correção de cor que muda com a hora; relevo nas paredes e no chão; filtragem anisotrópica. Qualidade BAIXA mantém só o céu simples e as luzes.
- Nos ajustes, o BRILHO continua valendo para a noite.
