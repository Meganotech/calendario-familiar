# Calendário Familiar

Calendário compartilhado por código, para Android (APK) e iPhone (instalado pelo Safari).

São três etapas, feitas uma única vez. A primeira já está pronta. Firebase guarda as agendas; GitHub compila o APK e publica a página do iPhone. Os planos gratuitos dos dois bastam para um grupo pequeno.

## 1. Banco de dados (Firebase): já feito

Projeto `calendario-familiar-aa360`, no plano gratuito Spark, com login por e-mail e senha, Realtime Database e as regras de `regras-firebase.json` publicadas. Os dados já estão em `web/config.js`.

A `apiKey` do Firebase só identifica o projeto e pode ficar pública; quem protege as agendas são as regras.

## 2. Compilação (GitHub)

1. Em https://github.com, crie um repositório **público** chamado `calendario-familiar`.
2. Em **Settings > Secrets and variables > Actions**, crie um segredo chamado `CHAVE_APK` e cole nele o conteúdo do arquivo `chave-apk.txt`.
3. Em **Settings > Pages**, no campo **Source**, escolha **GitHub Actions**.
4. Envie para o repositório tudo o que está dentro desta pasta, inclusive a pasta `.github`. O ramo precisa se chamar `main`.
5. Acompanhe na aba **Actions**. Quando ficar verde, está pronto.

Guarde `chave-apk.txt` em lugar seguro e nunca o envie ao repositório. Sem ele, não dá para atualizar o app já instalado nos celulares.

## 3. Instalação nos celulares

O endereço é `https://meganotech.github.io/calendario-familiar/`. Mande o mesmo link para todos.

- **Android:** abra o link, toque em **Baixar o app para Android** e abra o arquivo. O Android pede permissão para instalar de fora da Play Store.
- **iPhone:** abra o link no Safari, toque em **Compartilhar** e em **Adicionar à Tela de Início**.

Cada pessoa cria a própria conta. Depois, em **Agendas > Entrar com código**, digita o código recebido.

## O que saber

- Mudanças feitas por outra pessoa aparecem em até uns 15 segundos com o app aberto.
- Sem internet dá para consultar a última cópia, mas não para marcar eventos.
- No Android, o app tem despertador para os eventos e avisa quando alguém muda a agenda ou manda mensagem.
- Cada envio ao ramo `main` publica o site e a versão oficial. O ramo `teste` só gera o APK do Calendário Teste.
