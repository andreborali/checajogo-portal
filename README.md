# Checa Jogo

Aplicação web de página única para organizar apostas da Mega-Sena e conferir dezenas manualmente. Cadastre jogos individualmente ou importe listas, agrupe apostas por concurso, registre resultados e veja os jogos ordenados pela quantidade de acertos. Os dados ficam no armazenamento local do navegador; não há backend nem sincronização entre dispositivos.

> O Checa Jogo é uma ferramenta independente e não oficial. Não possui vínculo com a Caixa Econômica Federal ou operadores de apostas e não substitui a conferência nos canais oficiais.

## 🚀 Começando

As instruções abaixo preparam uma cópia local para desenvolvimento, testes e execução.

### 📋 Pré-requisitos

- [Node.js](https://nodejs.org/) `20.19+` ou `22.12+`, conforme o requisito do Vite.
- npm, incluído na instalação do Node.js.
- Git e acesso SSH ao GitHub para clonar pelo endereço abaixo.

### 🔧 Instalação

Clone o repositório e instale as dependências:

```bash
git clone git@github.com:andreborali/checajogo-portal.git
cd checajogo-portal
npm install
```

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

Abra o endereço indicado pelo Vite, normalmente `http://localhost:5173`.

## ✨ Funcionalidades

- Cadastre apostas manualmente ou importe TXT, CSV e texto colado, com prévia, validação e avisos de combinações repetidas.
- Cada aposta deve conter de 6 a 20 dezenas distintas entre `01` e `60`; o resultado do sorteio continua com exatamente seis.
- Crie concursos, associe apostas e registre manualmente as dezenas sorteadas.
- Confira e ordene as apostas pela quantidade de acertos.
- Edite apostas individualmente e remova jogos individualmente, em lote ou todas de uma vez.
- Exporte e importe backups JSON, escolhendo entre mesclar e substituir os dados locais.
- Use o tour guiado para conhecer os principais controles.

## 🔐 Dados e privacidade

As apostas, os concursos e os resultados são salvos no `localStorage` do navegador utilizado e não são sincronizados entre dispositivos. O Checa Jogo não envia dezenas, resultados, concursos, textos digitados, nomes de arquivos ou identificadores das apostas ao Google Analytics.

As métricas são opcionais. O Google Tag Manager só é carregado após consentimento; nesse caso, o site envia eventos genéricos de uso, como `bet_created`, `bets_imported` e `backup_exported`, sem o conteúdo das apostas. O Google pode processar dados técnicos e cookies conforme sua [política de privacidade](https://policies.google.com/privacy?hl=pt-BR). A escolha fica salva neste navegador e pode ser alterada em **Preferências de privacidade** no rodapé. Sem consentimento, o script não é carregado. Se o consentimento for retirado depois, a aplicação atualiza o estado para negado e deixa de enfileirar novos eventos; a tag já carregada pode permanecer até a página ser recarregada.

O container configurado é `GTM-WMQJ74DB`. Para receber os eventos no Google Analytics, configure no GTM uma tag GA4 para o evento personalizado `checa_jogo_action`, usando o parâmetro `action`. Configure também a tag de visualização de página para todas as páginas. O aplicativo não tem backend, e seus dados locais não são criptografados; outras pessoas com acesso ao mesmo perfil do navegador podem visualizá-los. Limpar os dados do navegador pode apagá-los, então exporte backups JSON para preservá-los.

## ⚙️ Executando os testes

Execute os testes automatizados com:

```bash
npm test
```

Os testes usam Vitest e cobrem validação e leitura de apostas, comparação de dezenas, ordenação por acertos e persistência local.

### 🔩 Testes de ponta a ponta

Não há testes de ponta a ponta configurados atualmente.

### ⌨️ Análise de estilo de código

Não há um comando de lint ou testes de estilo configurados. A verificação TypeScript e a compilação de produção são executadas por `npm run build`.

## 📦 Implantação

Gere a versão de produção:

```bash
npm run build
```

Os arquivos estáticos são gerados em `dist/` e podem ser publicados em uma hospedagem estática. O projeto não exige backend. Para conferir localmente a versão compilada:

```bash
npm run preview
```

Não há um provedor ou processo de implantação automática configurado neste repositório.

## 🛠️ Construído com

- [React](https://react.dev/) e [TypeScript](https://www.typescriptlang.org/) — interface e lógica da aplicação.
- [Vite](https://vite.dev/) — desenvolvimento e build de arquivos estáticos.
- [Vitest](https://vitest.dev/) — testes automatizados.

## 🖇️ Contribuindo

Sugestões e correções podem ser propostas por meio de uma issue ou pull request. Antes de enviar alterações, execute:

```bash
npm test
npm run build
```

Não há atualmente um arquivo separado de código de conduta ou guia detalhado de contribuição.

## 📖 Wiki

Este repositório não possui uma Wiki configurada. As instruções de instalação, execução e uso estão neste README e na própria aplicação.

## 📌 Versão

A versão declarada atualmente em `package.json` é `1.0.0`. As versões seguem o padrão [SemVer](https://semver.org/lang/pt-BR/).

## ✒️ Autor

- **André Borali** — [andreborali](https://github.com/andreborali)

## 📄 Licença

Este repositório ainda não contém um arquivo de licença. Consulte o autor antes de reutilizar ou redistribuir o código.

## 🎁 Agradecimentos

- À comunidade React, TypeScript e Vite pelas ferramentas utilizadas neste projeto.
- Ao [readme-template](https://github.com/andreborali/readme-template), cuja estrutura serviu de referência para este documento.

---

⌨️ com ❤️ por [André Borali](https://github.com/andreborali)
