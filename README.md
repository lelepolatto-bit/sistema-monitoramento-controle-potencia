# Sistema de Monitoramento e Controle de Potencia

Dashboard didatico para simulacao, monitoramento e analise de conversores estaticos monofasicos aplicados ao ensino de eletronica de potencia.

Site publicado:

[https://sistema-monitoramento-potencia.vercel.app/](https://sistema-monitoramento-potencia.vercel.app/)

Repositorio:

[https://github.com/lelepolatto-bit/sistema-monitoramento-controle-potencia](https://github.com/lelepolatto-bit/sistema-monitoramento-controle-potencia)

## Resumo do projeto

Este projeto foi desenvolvido como uma plataforma didatica para estudar conversores estaticos monofasicos a partir da integracao entre simulacao computacional, firmware embarcado, eletronica de potencia e visualizacao grafica em dashboard web.

A proposta central e permitir que o usuario selecione uma topologia de circuito, ajuste o angulo de disparo `alpha`, observe a forma de onda da tensao na carga e acompanhe grandezas eletricas calculadas, como tensao eficaz, corrente eficaz, potencia media, frequencia, periodo do detector de passagem por zero e atraso de disparo.

O sistema foi estruturado para apoiar ensaios com:

- detector de passagem por zero;
- retificador controlado de meia onda;
- retificador controlado de onda completa;
- controlador de tensao CA;
- comparacao entre valores medidos/simulados e valores teoricos;
- exportacao de dados e geracao automatica de relatorio.

## Objetivos

O objetivo geral do projeto e desenvolver uma plataforma de apoio ao ensino e analise de conversores estaticos monofasicos, unindo o comportamento eletrico dos circuitos de potencia com uma interface computacional de leitura, calculo e visualizacao.

Objetivos especificos:

- simular o detector de passagem por zero no Proteus;
- implementar firmware para leitura do sinal de sincronismo;
- gerar pulso de disparo para SCR/TRIAC em funcao do angulo `alpha`;
- simular retificadores controlados e controlador CA;
- desenvolver um dashboard tecnologico para visualizar dados e formas de onda;
- permitir varreduras de angulo de disparo;
- organizar os dados em tabelas exportaveis;
- gerar relatorios automaticamente;
- deixar uma estrutura preparada para receber dados de circuito externo ou simulacao por porta COM/local.

## Arquitetura geral

O sistema foi pensado como uma cadeia integrada. A rede CA e reduzida por transformador, passa pelo detector de passagem por zero, e o Arduino usa esse sincronismo para controlar o instante de disparo do dispositivo de potencia.

```text
Rede CA
  -> transformador 127 Vac / 12 Vac
  -> detector de passagem por zero
  -> Arduino Uno
  -> calculo do atraso de disparo
  -> pulso no gate via optoacoplador
  -> SCR/TRIAC
  -> carga
  -> aquisicao/simulacao de dados
  -> dashboard web
  -> graficos, tabelas e relatorio
```

No Proteus, o projeto foi dividido em blocos para facilitar o teste:

- fonte de 5 V;
- detector de passagem por zero;
- controlador com Arduino;
- circuito de disparo optoacoplado;
- retificador/controlador de potencia;
- carga;
- instrumentos virtuais, como terminal serial e osciloscopio.

## Detector de passagem por zero

O detector de passagem por zero e responsavel por fornecer ao microcontrolador uma referencia temporal da rede senoidal. Esse sincronismo e necessario porque o disparo do SCR ou TRIAC precisa ocorrer em um instante especifico do semiciclo.

A etapa considerada no projeto usa:

- transformador de 12 Vac;
- ponte retificadora;
- resistor limitador;
- optoacoplador 4N25;
- CI CD4093 com entrada Schmitt Trigger;
- saida digital `P0`.

O sinal `P0` e ligado ao pino `D2` do Arduino Uno, que corresponde a `PD2/INT0`. Em uma rede de 60 Hz, existem duas passagens por zero a cada ciclo completo, portanto a frequencia esperada do sincronismo e aproximadamente:

```text
f_zcd = 2 * f_rede
f_zcd = 2 * 60
f_zcd = 120 Hz
```

O periodo esperado entre pulsos consecutivos do detector e:

```text
T_zcd = 1 / 120
T_zcd = 0,008333 s
T_zcd = 8333 us
```

Esse valor aparece no dashboard como `Periodo ZCD`.

## Firmware Arduino

O firmware usa o pino `D2` como entrada de sincronismo e o pino de saida de gate para comandar o optoacoplador de disparo.

Logica principal:

1. O detector de passagem por zero gera um pulso digital em `P0`.
2. O Arduino detecta a borda do sinal em `D2/INT0`.
3. O firmware registra o instante com `micros()`.
4. O codigo calcula ou aplica o atraso de disparo.
5. Apos esse atraso, o Arduino gera um pulso no gate.
6. O pulso aciona o optoacoplador de disparo.
7. O SCR/TRIAC conduz a partir do angulo definido.

Mapeamento usado na simulacao:

| Sinal | Pino | Funcao |
|---|---:|---|
| `P0` | `D2 / PD2 / INT0` | entrada do detector de passagem por zero |
| rele de selecao | `D3` | habilitacao do caminho de potencia |
| gate | `D4` | pulso de disparo para MOC3021/SCR |
| rele da carga | `D5` | habilitacao da carga |
| serial TX | `D1` | envio ao terminal/dashboard/coletor |
| serial RX | `D0` | recepcao serial |

## Calculo do atraso de disparo

O angulo de disparo `alpha` define em que ponto do semiciclo o SCR ou TRIAC deve receber o pulso de gate. Para rede de 60 Hz:

```text
T_rede = 1 / 60 = 16,666 ms
T_meio_ciclo = 8,333 ms = 8333 us
```

Como `alpha` varia de `0` a `180` graus em um semiciclo:

```text
atraso_us = (alpha / 180) * 8333
```

Exemplos:

| Alpha | Atraso aproximado |
|---:|---:|
| 0 graus | 0 us |
| 30 graus | 1389 us |
| 60 graus | 2778 us |
| 90 graus | 4167 us |
| 120 graus | 5555 us |
| 150 graus | 6944 us |
| 180 graus | 8333 us |

No dashboard, esse valor aparece como `Atraso calculado`.

## Pulso no gate

O pulso no gate e o pulso eletrico aplicado ao terminal de disparo do SCR/TRIAC. Ele nao e a potencia entregue a carga; ele e apenas o comando de disparo.

No caso do SCR, depois que ele dispara, ele permanece conduzindo enquanto houver corrente acima da corrente de manutencao. Em uma carga resistiva com alimentacao CA, a conducao normalmente termina no fim do semiciclo.

No dashboard, o usuario pode ajustar a largura do pulso em microssegundos. Na simulacao foram usados valores como:

- `500 us`;
- `1000 us`;
- valores maiores quando necessario para facilitar a convergencia da simulacao.

## Retificador controlado de meia onda

O retificador controlado de meia onda utiliza um SCR em serie com a carga. Durante o semiciclo positivo, o SCR fica bloqueado ate receber o pulso de gate no angulo `alpha`. Depois do disparo, a tensao da carga acompanha a senoide ate o final do semiciclo positivo.

Para carga resistiva, considerando entrada `V_s` em RMS:

```text
V_m = sqrt(2) * V_s
```

A tensao eficaz teorica na carga e calculada por:

```text
Vrms_meia = V_m * sqrt( (1 / (2*pi)) * integral_alpha_pi(sin^2(theta) dtheta) )
```

Como:

```text
integral_alpha_pi(sin^2(theta) dtheta)
  = ((pi - alpha) / 2) + (sin(2*alpha) / 4)
```

Entao:

```text
Vrms_meia = V_m * sqrt( [((pi - alpha)/2) + (sin(2*alpha)/4)] / (2*pi) )
```

Esse e o modelo usado para representar a reducao da tensao eficaz quando o angulo `alpha` aumenta.

## Retificador controlado de onda completa

O retificador controlado de onda completa usa dispositivos controlados para conduzir nos dois semiciclos. A diferenca principal em relacao a meia onda e que ha transferencia de energia tanto no semiciclo positivo quanto no negativo, resultando em maior valor eficaz para a mesma tensao de entrada e o mesmo angulo de disparo.

Para carga resistiva, o modelo ideal adotado no dashboard e:

```text
Vrms_onda_completa = V_m * sqrt( [((pi - alpha)/2) + (sin(2*alpha)/4)] / pi )
```

A diferenca em relacao ao caso de meia onda esta no denominador. Como ha conducao nos dois semiciclos, a contribuicao eficaz ocorre duas vezes por periodo da rede.

## Controlador de tensao CA

O controlador CA regula a tensao eficaz entregue a uma carga em corrente alternada por controle de fase. Em vez de retificar a forma de onda, ele controla a porcao conduzida em cada semiciclo da senoide CA.

No comportamento ideal com carga resistiva, quanto menor o angulo `alpha`, maior o intervalo de conducao e maior a tensao eficaz aplicada a carga. Quanto maior `alpha`, menor a parte da senoide entregue a carga.

O modelo computacional segue a mesma ideia de integracao por semiciclo usada na onda completa, mas representa a saida alternada controlada em vez de uma saida retificada.

## Calculos eletricos do dashboard

O dashboard usa como padrao:

```text
V_s = 12 Vrms
R = 24 ohms
f = 60 Hz
T_zcd = 8333 us
```

A partir da tensao eficaz calculada ou importada, sao obtidas as demais grandezas:

```text
Irms = Vrms / R
```

```text
P = Vrms^2 / R
```

```text
S = V_s * Irms
```

```text
FP = P / S
```

Onde:

- `Irms` e a corrente eficaz na carga;
- `P` e a potencia media dissipada na carga resistiva;
- `S` e a potencia aparente considerada a partir da fonte;
- `FP` e o fator de potencia estimado.

O dashboard tambem calcula uma temperatura estimada para fins didaticos:

```text
temperatura = 28 + 1,8 * P
```

Essa temperatura nao representa uma medicao fisica real de componente; ela funciona como indicador visual associado ao aumento de potencia no ensaio.

## Exemplo numerico

Para `V_s = 12 Vrms`, `R = 24 ohms` e `alpha = 90 graus`:

```text
V_m = sqrt(2) * 12 = 16,97 V
```

```text
atraso_us = (90 / 180) * 8333 = 4167 us
```

Para meia onda:

```text
Vrms_meia ~= 6,0 V
Irms ~= 6,0 / 24 = 0,25 A
P ~= 6,0^2 / 24 = 1,5 W
```

Esses valores sao coerentes com a faixa mostrada no dashboard para o ensaio de meia onda com `alpha = 90 graus`.

## Dashboard web

O dashboard foi desenvolvido para centralizar as informacoes da simulacao e permitir analise visual do comportamento dos conversores.

Abas principais:

| Aba | Funcao |
|---|---|
| Visao geral | ajuste do circuito, nome do ensaio, alpha, entrada, carga, pulso no gate e principais indicadores |
| Osciloscopio | formas de onda em funcao do tempo |
| Medicoes | entrada manual de valores medidos/simulados e resumo estatistico |
| Comparacoes | comparacao entre topologias e entre valores medidos/modelados e teoricos |
| Dados | tabela completa, importacao/exportacao CSV e geracao de relatorio |

Indicadores exibidos:

- `Vrms carga` em volts;
- `Irms carga` em amperes;
- `Potencia media` em watts;
- `Fator de potencia`;
- `Frequencia` em hertz;
- `Periodo ZCD` em microssegundos;
- `Atraso calculado` em microssegundos;
- `Temperatura` estimada em graus Celsius.

## Graficos

O dashboard apresenta graficos com unidades nos eixos e legenda das grandezas. A forma de onda principal representa:

- tensao de entrada;
- tensao na carga;
- pulso de gate;
- tempo em milissegundos.

A tensao de entrada aparece como referencia da senoide de 12 Vrms. A tensao na carga muda conforme a topologia escolhida e o angulo `alpha`. O pulso de gate indica o instante de disparo.

Quando `alpha` e reduzido, a conducao comeca mais cedo e a potencia entregue a carga aumenta. Quando `alpha` aumenta, a conducao comeca mais tarde e a potencia diminui.

## Gerar ponto e gerar varredura

O botao `Gerar ponto` cria registros para o valor atual de `alpha`. Ele serve para testar um unico ponto de operacao.

O botao `Gerar varredura` cria registros para varios valores de `alpha`, permitindo comparar como tensao, corrente e potencia mudam de acordo com o angulo de disparo.

## Dados medidos, simulados e teoricos

O dashboard trabalha com duas referencias:

- valores teoricos, calculados pelas equacoes ideais;
- valores medidos/simulados/modelados, usados para representar dados obtidos por simulacao, importacao ou ensaio.

Na versao atual do dashboard, os pontos gerados internamente sao produzidos por modelo computacional com pequenas variacoes numericas para representar comportamento de simulacao. O usuario tambem pode adicionar medicoes manualmente ou importar uma tabela CSV.

Isso permite comparar:

- `Vrms medido` com `Vrms teorico`;
- `Potencia medida` com `Potencia teorica`;
- erro medio de tensao eficaz;
- resposta dos circuitos para diferentes angulos de disparo.

## Formato de dados CSV

O dashboard aceita importacao de dados em CSV na aba `Dados`. Um arquivo pode conter colunas como:

```csv
tipo,ensaio,circuito,tempo_ms,alpha_graus,atraso_us,pulso_gate_us,periodo_zcd_us,frequencia_hz,vrms_v,irms_a,potencia_w,vrms_teorico_v,irms_teorico_a,potencia_teorica_w,erro_vrms_v,temperatura_c,observacao
medicao,ensaio_meia_onda_alpha,Retificador controlado de meia onda,0,90,4167,1000,8333,60,5.926,0.2469,1.463,6.000,0.2500,1.500,-0.074,30.63,alpha_90
```

As colunas mais importantes para os graficos e comparacoes sao:

- `alpha_graus`;
- `atraso_us`;
- `periodo_zcd_us`;
- `frequencia_hz`;
- `vrms_v`;
- `irms_a`;
- `potencia_w`;
- `vrms_teorico_v`;
- `potencia_teorica_w`;
- `erro_vrms_v`.

## Comunicacao com circuito externo

O projeto foi organizado para permitir uso com circuito externo ou com dados vindos de simulacao. A arquitetura prevista e:

```text
Arduino/ESP32/circuito do usuario
  -> USB/Serial ou conversor serial
  -> porta COM do computador
  -> navegador/coletor local
  -> dashboard
```

No Proteus, a comunicacao pode ser feita por:

```text
Arduino no Proteus
  -> TX/RX
  -> Virtual Terminal ou COMPIM
  -> porta COM virtual
  -> coletor serial/local
  -> CSV ou dashboard
```

Observacao importante: o dashboard publicado na web acessa apenas recursos locais autorizados pelo navegador e pelo sistema operacional. Ele nao acessa remotamente um Proteus aberto em outro computador. Para ligar um circuito real ou simulado, a maquina que abre o dashboard precisa receber esses dados localmente.

## Como usar o dashboard

1. Acesse [https://sistema-monitoramento-potencia.vercel.app/](https://sistema-monitoramento-potencia.vercel.app/).
2. Selecione o tipo de circuito.
3. Defina o nome do ensaio.
4. Ajuste `alpha` pelo controle deslizante ou pelo campo numerico.
5. Confirme a entrada, normalmente `12 Vrms`.
6. Defina o valor da carga em ohms.
7. Ajuste a largura do pulso de gate, se necessario.
8. Clique em `Gerar ponto` para criar uma amostra.
9. Clique em `Gerar varredura` para gerar varios pontos de comparacao.
10. Acesse as abas de osciloscopio, medicoes, comparacoes e dados.
11. Exporte o CSV ou gere o relatorio na aba `Dados`.

## Estrutura do repositorio

```text
sistema-monitoramento-controle-potencia/
  index.html
  styles.css
  app.js
  assets/
  docs/
  README.md
```

Arquivos principais:

| Arquivo | Funcao |
|---|---|
| `index.html` | estrutura das abas e campos do dashboard |
| `styles.css` | tema visual tecnologico e layout responsivo |
| `app.js` | calculos, graficos, tabelas, exportacao e logica do dashboard |
| `assets/` | imagens dos circuitos e graficos teoricos |
| `docs/` | documentacao auxiliar do projeto |

## Estrutura local da IC

A pasta local da IC foi organizada em:

```text
IC pablito/
  01_Relatorio_Final/
  02_Proteus_Simulacoes/
  03_Firmwares_Arduino_ESP32/
  04_Dashboard_Web/
  05_Documentacao_Guias/
  06_PCB_Gerbers_Placas/
  07_Referencias_Antigas/
```

Essa organizacao separa relatorio, simulacoes Proteus, firmwares, dashboard, documentacao, arquivos de placa e referencias antigas.

## Resultados esperados

Para entrada de `12 Vrms`, carga resistiva e rede de `60 Hz`, espera-se:

- `Periodo ZCD` proximo de `8333 us`;
- `Frequencia` de rede igual a `60 Hz`;
- `Atraso calculado` proporcional ao angulo `alpha`;
- maior tensao eficaz para `alpha` baixo;
- menor tensao eficaz para `alpha` alto;
- potencia diminuindo conforme o intervalo de conducao diminui;
- onda de meia onda conduzindo apenas no semiciclo positivo;
- onda completa conduzindo nos dois semiciclos retificados;
- controlador CA mantendo caracteristica alternada com controle de fase.

## Limitacoes

O projeto foi desenvolvido com foco em simulacao, modelagem computacional e dashboard didatico. A estrutura permite continuidade para ensaios fisicos, mas a validacao completa em bancada depende da montagem, instrumentacao e coleta experimental.

Os resultados apresentados pelo dashboard devem ser interpretados como apoio de analise e ensino. Para uso experimental, os valores devem ser comparados com medicoes reais obtidas por instrumentos adequados.

## Trabalhos futuros

Possiveis evolucoes:

- concluir integracao fisica completa com hardware;
- implementar leitura direta por Web Serial no dashboard publicado;
- usar ESP32 para aquisicao e envio de dados;
- integrar Raspberry Pi como intermediario de comunicacao;
- registrar dados em banco de dados;
- adicionar novas topologias de conversores;
- ampliar comparacoes entre simulacao Proteus, modelo teorico e bancada real;
- gerar relatorios em formato ABNT diretamente pelo dashboard.

## Documentacao complementar

- [`docs/README_PROJETO_COMPLETO.md`](docs/README_PROJETO_COMPLETO.md)
- [`docs/ESTRUTURA_LOCAL.md`](docs/ESTRUTURA_LOCAL.md)
- [`docs/COMUNICACAO_COM_DASHBOARD.md`](docs/COMUNICACAO_COM_DASHBOARD.md)

## Autoria

Projeto desenvolvido como parte de Iniciacao Cientifica em eletronica de potencia, com foco em simulacao, controle, monitoramento e visualizacao didatica de conversores estaticos monofasicos.
