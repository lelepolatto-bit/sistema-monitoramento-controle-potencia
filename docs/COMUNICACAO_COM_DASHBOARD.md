# Comunicacao via COM com o dashboard

O dashboard foi preparado para receber dados de um circuito local por comunicacao serial.

## Uso com circuito fisico

```text
Arduino/ESP32/circuito do usuario
-> cabo USB ou conversor serial
-> porta COM do computador
-> navegador Chrome ou Edge
-> dashboard publicado
```

O usuario abre o dashboard, clica para conectar a serial e permite o acesso a porta COM local.

## Uso com Proteus

```text
Arduino no Proteus
-> TX/RX
-> Virtual Terminal ou COMPIM
-> porta COM virtual
-> dashboard ou coletor serial
```

## Requisitos

- Baud rate recomendado: 9600.
- Navegador recomendado: Chrome ou Edge.
- O site precisa ser aberto em HTTPS, como ocorre no Vercel.
- O circuito precisa enviar dados no formato esperado.

## Limite importante

O dashboard online acessa apenas a porta COM do computador em que ele esta aberto. Ele nao acessa remotamente o Proteus ou o hardware de outro computador sem um servidor intermediario.
