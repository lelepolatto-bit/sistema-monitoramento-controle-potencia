# Sistema de Monitoramento e Controle de Potencia

Dashboard didatico desenvolvido para a IC de Eletronica de Potencia.

## Link publicado

https://sistema-monitoramento-potencia.vercel.app/

## Objetivo

O projeto integra simulacao de conversores monofasicos, processamento computacional e visualizacao em dashboard.

Topologias consideradas:

- Detector de passagem por zero.
- Retificador controlado de meia onda.
- Retificador controlado de onda completa.
- Controlador de tensao CA.

## Funcionamento do dashboard

O usuario pode selecionar o tipo de circuito, ajustar o angulo de disparo alfa, definir a tensao de entrada, carga e largura do pulso de gate. O dashboard calcula e apresenta:

- tensao eficaz na carga;
- corrente eficaz;
- potencia media;
- fator de potencia;
- frequencia;
- periodo do detector de passagem por zero;
- atraso de disparo;
- graficos e tabela de dados.

## Comunicacao com circuito externo

O dashboard pode ser usado com dados simulados/modelados ou com um circuito externo conectado por porta COM local.

Fluxo previsto:

```text
Circuito ou Arduino do usuario
-> USB/Serial
-> Porta COM local
-> Navegador com Web Serial
-> Dashboard
```

Para funcionar, o navegador precisa ter permissao de acesso serial e o circuito deve enviar dados no formato esperado pelo dashboard.

## Observacao sobre Proteus

No ambiente Proteus, a comunicacao pode ser feita por Virtual Terminal ou COMPIM, encaminhando dados seriais para uma porta COM virtual do Windows.

O dashboard publicado na web nao acessa diretamente o Proteus de outro computador; ele acessa apenas portas seriais locais da maquina onde o usuario abriu o site.
