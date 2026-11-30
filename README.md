# CARTRACK DOCUMENT WORKSPACE — v2.1.0

Extensão Chrome (Manifest V3, painel lateral) para gerar propostas comerciais em Word e preparar contratos a partir de documentos do cliente. Todo o processamento é local: os documentos não são enviados para serviços externos.

---

## Instalação e atualização

1. Extrai o ZIP para uma pasta.
2. No Chrome, abre `chrome://extensions` e ativa o **Modo de programador**.
3. Clica em **Carregar expandida** e seleciona a pasta extraída (a que contém o `manifest.json`).
4. Para atualizar: **substitui a pasta inteira** pela nova e clica em **Recarregar** na extensão.
   Na v2.1.0 os ficheiros mudaram de sítio, por isso não copies os novos ficheiros por cima dos antigos.

Os dados já guardados (propostas, contrato, assinatura) são mantidos: as chaves do `chrome.storage.local` não mudaram.

## Utilização

- **Início**: atalhos para uma nova proposta ou um novo contrato.
- **Propostas**: escolhe o modelo, importa os dados do CRM (ou preenche-os à mão), ajusta os serviços e gera o Word. A pré-visualização abre num separador e atualiza-se sozinha enquanto editas.
- **Contratos**: arrasta a Certidão Permanente, os DUA, as listagens de viaturas e o comprovativo de IBAN, clica em **Analisar documentos** e revê os dados preenchidos.
- **Config.**: edita a assinatura (nome e telemóvel; o e-mail é gerado automaticamente).

---

## Arquitetura (v2.1.0)

```text
Cartrack-Document-Workspace/
├── manifest.json
├── background.js              abre o painel lateral ao clicar no ícone
├── sidepanel.html             interface principal
├── preview.html               pré-visualização da proposta
│
├── assets/
│   ├── css/
│   │   ├── style.css          base, layout, navegação, dashboard, propostas, tema
│   │   ├── components.css     documentos, viaturas, dados do cliente, modal, progresso
│   │   └── preview.css        pré-visualização
│   └── icons/
│
├── templates/
│   ├── proposals/             template.docx, template-vision.docx, template-vision-tvde.docx
│   └── contracts/             Contrato Fleet.pdf
│
├── lib/                       bibliotecas externas (JSZip, PDF.js, pdf-lib, Tesseract) — não editar
│
└── js/
    ├── core/                  partilhado por todos os módulos
    │   ├── utils.js           $, datas, IDs, leitura de recursos, descargas
    │   ├── formatters.js      maiúsculas, nome da empresa, matrículas, cores
    │   ├── validators.js      NIF, matrícula, IBAN (MOD 97)
    │   ├── events.js          eventos entre módulos (documentos → contratos)
    │   ├── storage.js         acesso ao chrome.storage.local e chaves
    │   ├── dialog.js          modal de confirmação da extensão
    │   ├── crm.js             leitura da ficha de lead do CRM
    │   ├── navigation.js      Início / Propostas / Contratos / Config.
    │   └── app.js             arranque (último script)
    │
    ├── proposals/
    │   ├── proposal-pricing.js    formato dos preços (9,00 € / OFERTA / N.A)
    │   ├── proposal-greeting.js   saudação automática Sr./Sra.
    │   ├── proposal-templates.js  modelos, serviços e preços predefinidos, serviços prontos
    │   ├── proposal-rules.js      capa, campos obrigatórios, validação, ordenação
    │   ├── proposal-store.js      chaves guardadas e conversão para o estado
    │   ├── proposal-generator.js  preenchimento do Word (.docx)
    │   ├── proposal-services.js   editor da tabela de serviços
    │   ├── proposal-form.js       formulário, troca de modelo, gravação/recuperação
    │   ├── proposals.js           ações: CRM, gerar, pré-visualizar, limpar
    │   └── proposal-preview.js    página preview.html
    │
    ├── documents/
    │   ├── document-reader.js     texto de TXT, DOCX, PDF (PDF.js) e imagens
    │   ├── document-ocr.js        Tesseract local, pré-processamento, confiança
    │   ├── dua-ocr.js             leitura do DUA em PDF por zonas (recortes)
    │   ├── document-classifier.js tipo do documento
    │   ├── certificate-parser.js  Certidão Permanente
    │   ├── dua-parser.js          campos A, B, D.1, D.3 e R do DUA
    │   ├── vehicle-list-parser.js listagens de viaturas
    │   ├── iban-parser.js         IBAN português (validado)
    │   ├── document-list.js       cartões dos documentos e barras de progresso
    │   └── document-ai.js         orquestrador: ler → classificar → interpretar → emitir
    │
    ├── contracts/
    │   ├── contract-validation.js avisos de confirmação das viaturas
    │   ├── contract-vehicles.js   viaturas: cartões, DUA, listagens
    │   ├── contract-form.js       dados do cliente, IBAN, gravação/recuperação
    │   ├── contracts.js           liga documentos, CRM, adicionar e limpar
    │   ├── contract-registry.js   ⚠ modelo do contrato PDF (ainda não ligado)
    │   └── contract-generator.js  ⚠ preenchimento do PDF (ainda não ligado)
    │
    ├── dashboard/dashboard.js     atalhos do Início
    └── settings/settings.js       assinatura e configuração inicial
```

### Onde alterar cada coisa

| Quero alterar… | Ficheiro |
|---|---|
| Um preço, serviço por omissão ou serviço pronto | `js/proposals/proposal-templates.js` |
| Um modelo Word | `templates/proposals/` e, se for um modelo novo, `proposal-templates.js` |
| Regras de capa, campos obrigatórios ou validações da proposta | `js/proposals/proposal-rules.js` |
| O que é escrito no Word (tabelas, capa, assinatura) | `js/proposals/proposal-generator.js` |
| A tabela de serviços no painel | `js/proposals/proposal-services.js` |
| A leitura de um campo do DUA | `js/documents/dua-parser.js` |
| As zonas de recorte do DUA em PDF | `DUA_REGIONS` em `js/documents/dua-ocr.js` |
| O OCR (idiomas, pré-processamento) | `js/documents/document-ocr.js` |
| A deteção do tipo de documento | `js/documents/document-classifier.js` |
| A leitura da Certidão Permanente | `js/documents/certificate-parser.js` |
| Quando aparecem avisos nas viaturas (limiar de 75%) | `js/contracts/contract-validation.js` |
| Os campos do cliente do contrato | `js/contracts/contract-form.js` e `sidepanel.html` |
| A leitura do CRM | `js/core/crm.js` |
| A navegação ou uma nova vista | `js/core/navigation.js` e `sidepanel.html` |
| As chaves do armazenamento | `js/core/storage.js` e `js/proposals/proposal-store.js` |

### Regras da arquitetura

1. **Sem ES modules.** Os scripts são clássicos, como antes: cada ficheiro é uma função autoexecutável que regista **um** objeto global (`CTUtils`, `CTDuaParser`, …). Não é preciso alterar o `manifest.json` nem a CSP. O PDF.js continua a ser importado a pedido (`import()` de `lib/pdf.mjs`).
2. **Ordem de carregamento** (ver `sidepanel.html`): `lib` → `core` → `proposals` → `documents` → `contracts` → `dashboard`/`settings` → `core/app.js`. Um ficheiro só pode usar, no carregamento, o que foi carregado antes dele.
3. **Nada arranca sozinho.** Os módulos só se registam. É o `app.js` que chama os `init()` por ordem e recupera os dados guardados.
4. **Dependências num só sentido.** `core` não depende de nenhum módulo. `documents/` não conhece `contracts/`: interpreta os documentos e emite eventos (`core/events.js`). `contracts/` escuta-os, aplica os dados e devolve o resultado (`event.detail.waitUntil`), que entra no resumo final da análise. Não há dependências circulares.
5. **Lógica separada da interface.** Os parsers (`*-parser.js`, `document-classifier.js`), as regras (`proposal-rules.js`, `contract-validation.js`) e o `core/formatters.js`/`validators.js` são funções puras, sem DOM. Podem ser testados isoladamente.
6. **Namespace `CT` das propostas.** `proposal-pricing/greeting/templates/rules.js` acrescentam funções ao mesmo objeto `CT`, partilhado pelo painel, pela pré-visualização e pelo gerador Word.

### Objetos globais

| Global | Ficheiro |
|---|---|
| `CTUtils`, `CTFormat`, `CTValidators`, `CTEvents`, `CTStorage`, `CTDialog`, `CTCrm`, `CTNavigation` | `js/core/` |
| `CT`, `CTStore`, `CTDoc`, `CTProposalServices`, `CTProposalForm`, `CTProposals` | `js/proposals/` |
| `CTOcr`, `CTDocumentReader`, `CTDuaOcr`, `CTDocumentClassifier`, `CTCertificateParser`, `CTDuaParser`, `CTVehicleListParser`, `CTIbanParser`, `CTDocumentList`, `CTDocumentAI` | `js/documents/` |
| `CTContractValidation`, `CTContractVehicles`, `CTContractForm`, `CTContracts` | `js/contracts/` |
| `CTDashboard`, `CTSettings` | `js/dashboard/`, `js/settings/` |

### Eventos (documentos → contratos)

| Evento | Dados |
|---|---|
| `ct:document-extracted` | `candidates` da Certidão Permanente |
| `ct:dua-extracted` | `vehicle` { matricula, marca, modelo, ano, cor }, `confidence` { matricula, modelo } |
| `ct:vehicle-list-extracted` | `vehicles` [ … ] |
| `ct:iban-extracted` | `iban` (já validado) |

### Armazenamento (`chrome.storage.local`)

| Chave | Conteúdo |
|---|---|
| `company`, `nif`, `contact`, `date`, `vehicleCount`, `template`, `greeting`, `clientType`, `term`, `servicesByTpl`, `leadId` | proposta (`services` = formato antigo v1.2, ainda lido) |
| `contractData` | `contractCompany` … `contractLocality`, `contractIban`, `vehicles[]` (com `ocrConfidence` opcional) |
| `contractLeadId` | último lead importado para o contrato |
| `userProfile` | `{ name, phone, email, configured }` |

---

## Limitações conhecidas

- **Geração do contrato PDF:** o botão "Gerar contrato PDF" continua desativado. `contract-registry.js` e `contract-generator.js` estão preparados, mas os nomes dos campos do registo não correspondem integralmente aos campos reais de `templates/contracts/Contrato Fleet.pdf`. Por isso não são carregados pelo `sidepanel.html` (estão documentados no início de cada ficheiro, com os passos para os ativar).
- O IBAN só é preenchido automaticamente para IBAN portugueses (PT, 25 caracteres) com dígito de controlo válido.
- A lista de documentos fica só em memória durante a sessão; os bytes dos ficheiros não são guardados.
- O seletor "Tipo de contrato" tem apenas o contrato Fleet.

---

## Histórico de versões

### VERSÃO 2.1.0 — REESTRUTURAÇÃO DA ARQUITETURA

**Organização**
- `sidepanel.js` (2.624 linhas) e `document-ai.js` (1.526 linhas) divididos em módulos com uma responsabilidade cada (ver Arquitetura).
- Pastas `js/core`, `js/proposals`, `js/documents`, `js/contracts`, `js/dashboard` e `js/settings`. Estilos em `assets/css`, ícones em `assets/icons` e modelos em `templates/`.
- `style.css`: removido um bloco de cerca de 530 linhas que estava duplicado e as regras sem HTML correspondente. O resto foi dividido em `style.css` e `components.css`. Os estilos calculados de todos os elementos foram comparados com a versão anterior e são idênticos.
- Removido código duplicado ou sem uso: `generateEmail` duplicado, `getBuf` duplicado, três normalizadores de matrícula, `normalizeDuaPlateOCR`, `saveUserProfile`, `escapeRegExp`, `switchMainTab` e o painel HTML "Dados identificados no documento", que não estava ligado a nenhum código.
- Removidos os registos na consola com o texto OCR dos recortes do DUA e com os campos extraídos (privacidade).

**Correções**
- Pré-visualização: o botão abria um endereço inexistente (`preview.html` estava em `proposal/ui/` e os scripts tinham caminhos errados). Passou para a raiz e funciona. Se o separador já estiver aberto, é reutilizado.
- Nos campos do contrato e das viaturas já é possível escrever espaços. Antes, a conversão para maiúsculas removia o espaço logo que era escrito ("TRANSPORTES DA SERRA" ficava "TRANSPORTESDASERRA").
- O resumo final da análise de documentos é sempre o último texto apresentado e inclui o resultado de cada documento. Antes, as mensagens chegavam por uma ordem imprevisível e podiam esconder o resumo.
- Um DUA sem matrícula válida passa a ficar assinalado como "requer confirmação" no cartão do documento.

**Funcionalidades das v2.0.4 a 2.0.7 repostas** (o HTML, o CSS e o README já as tinham, mas o JavaScript não):
- Modal interno para "Limpar dados" do contrato, em vez do `confirm()` do Chrome.
- O campo IBAN é gravado, recuperado e convertido para maiúsculas.
- Extração automática do IBAN do comprovativo (texto ou OCR), com correção O/0, I/1… só na parte numérica, validação MOD 97 e espaços preservados. Um IBAN que não valide não é preenchido e o documento fica para confirmação.
- Barra de progresso individual em cada documento (leitura de páginas PDF, OCR, recortes do DUA).
- Os avisos de Matrícula e Modelo só aparecem quando a confiança do OCR é inferior a 75% (zona A-B e zona D.3 nos PDF; confiança geral nas fotografias), ou na matrícula de uma viatura provisória. Ao confirmar o campo (sair do campo após editar), o aviso desaparece. Importar uma listagem limpa a confiança OCR.

**Sem alterações de comportamento** nos fluxos de propostas, CRM, geração Word, regras de serviços, Certidão Permanente, DUA e listagens. O conteúdo dos documentos Word gerados (`word/document.xml`) é idêntico ao da v2.0.7 em todos os modelos testados (Standard, CN5, Tacógrafos, Máquinas, Vision empresa/particular e TVDE).

### ALTERAÇÕES v1.9.0

- Adicionado botão de configuração (⚙) junto ao logótipo CARTRACK para editar os dados da assinatura.
- A edição da assinatura permite atualizar o nome e o número de telemóvel.
- O endereço de e-mail é gerado automaticamente com base no nome introduzido.
- Removida a necessidade de apresentar permanentemente a secção de configuração da assinatura.
- O tratamento da saudação passou a ser totalmente automático, sem necessidade de seleção manual no painel.
- Driver ID passa a aparecer como primeira opção no menu de serviços predefinidos.
- Removida a opção inicial "Seleciona um serviço…" do menu suspenso.
- Melhorada a organização e documentação interna do código.

### ALTERAÇÕES v1.8.0 — MODELOS VISION

- Novos modelos no seletor: **Vision** e **Vision TVDE** (ficheiros `template-vision.docx` e `template-vision-tvde.docx`).
- Vision: identificação automática de empresa ou particular pelo nome (termina em Lda, Limitada, Unipessoal, SA, S.A., SGPS ou CRL = empresa).
- A identificação pode ser corrigida no campo "Tipo de cliente" (Automático / Empresa / Particular).
- Empresa: capa com Empresa, Nº Contribuinte, A/c e Data.
- Particular: capa só com Nome e Data (as linhas de NIF e A/c são removidas e a Data sobe).
- Vision TVDE: capa só com Nome e Data, sem informação sobre IA.
- Vision TVDE: tabela com Cartrack Dual Vision, Sistema Base – Localização (OFERTA) e E-taco Lite (OFERTA).
- A quantidade de viaturas no modelo TVDE fica definida como 1 quando o campo está vazio.
- Nos modelos Vision, o painel esconde NIF/Contacto quando não se aplicam, muda "Empresa" para "Nome" e esconde o tratamento (sem saudação).
- A fidelização escolhida atualiza "Fidelização: N meses" no modelo Vision.
- Sub-pontos com * continuam a sair da tabela para um parágrafo abaixo.
- Corrigida a ordem do alinhamento nas células (o Word podia assinalar o documento como inválido).

### ALTERAÇÕES v1.7.0

- Ao adicionar Inibição de arranque, o Driver ID é incluído automaticamente caso ainda não exista na lista.
- Lembretes e Formação da Plataforma ficam sempre nas duas últimas linhas, por esta ordem.
- Novos serviços são posicionados após Sistema Base/Ligação CAN-BUS e antes das duas linhas finais.

### ALTERAÇÕES v1.5

- Removido o modelo de proposta Driver ID.
- Removido o serviço pronto Driver ID. A Inibição de arranque mantém a indicação de que requer Driver ID.
- A seleção de um serviço pronto no menu suspenso adiciona-o automaticamente; removido o botão de confirmação.
- Removidos os botões e a funcionalidade de exportação PDF da extensão e da pré-visualização.

### ALTERAÇÕES v1.4

- Valores numéricos e ofertas centrados horizontal e verticalmente nas células da tabela.
- Notas adicionais iniciadas por * são retiradas da tabela e apresentadas num parágrafo imediatamente abaixo, em fonte 10 pt.
- Nomes dos modelos simplificados no seletor (sem as indicações "sem CAN-BUS" / "exige CAN-BUS").
- Máquinas usa a linha unificada "Sistema Base + Ligação CAN-BUS – Localização + Controlo de abastecimentos" a 11,00 €.
- Serviços prontos: Imobilização remota (0,00 € mensal / 100,00 € instalação) e Inibição de arranque.

### PRIVACIDADE

Os dados das propostas e a configuração da assinatura continuam guardados localmente no Chrome, através do armazenamento local da extensão.

### ALTERAÇÕES v2.0.0 — WORKSPACE E EXPERIÊNCIA DOCUMENTAL

- Adicionado dashboard inicial com atalhos para nova proposta e novo contrato.
- Navegação reorganizada em Início, Propostas, Contratos e Configurações.
- Mantidos os fluxos existentes de propostas, importação do CRM, templates Word e pré-visualização.
- Upload de documentos passa a aceitar seleção múltipla e arrastar/largar.
- A análise documental passa a ser iniciada explicitamente pelo utilizador, em vez de arrancar automaticamente ao selecionar ficheiros.
- Criada lista de documentos com estado individual, classificação manual, substituição, remoção e abertura do original.
- Mantida a extração local existente para Certidão Permanente e DUA.
- A leitura por recortes de PDFs é agora tentada também quando a classificação inicial não é conclusiva.
- Removidos logs que expunham o texto OCR e os campos extraídos da Certidão Permanente.
- Não foram adicionadas permissões novas ao Manifest V3.

### LIMITAÇÕES CONHECIDAS DA VERSÃO 2.0.3 (histórico)

- O comprovativo de IBAN pode ser classificado automaticamente, mas a extração automática de titular/IBAN/banco ainda não existe.
- O módulo de contratos existente contém um registo e um gerador PDF parcialmente preparados, mas não está ligado à interface. O esquema de campos atual não corresponde integralmente aos campos reais do PDF. Por segurança, esta atualização não ativa uma geração de contratos que poderia preencher campos errados.
- O template de contrato fornecido é PDF editável; não existe neste pacote um template Word de contrato.
- A revisão de dados ainda utiliza os campos existentes no formulário do contrato. Não existe ainda um painel unificado de proveniência por campo, comparação entre documentos, nem destaque das zonas de origem.
- A extensão continua a utilizar o Chrome Side Panel; não foi criada uma página workspace separada.
- O dashboard mostra o estado dos módulos, não um histórico persistente de processos individuais.

Os documentos selecionados são processados localmente pelo código da extensão. A lista e os estados dos ficheiros permanecem em memória durante a sessão; os bytes dos documentos não são guardados no chrome.storage.local.


### ALTERAÇÕES v2.0.1 — IDENTIDADE CARTRACK E IDENTIFICAÇÃO AUTOMÁTICA

- Acentos visuais da interface uniformizados com o laranja Cartrack, incluindo navegação, botões, foco dos campos e área de carregamento documental.
- Removido o botão de engrenagem duplicado junto ao logótipo. A edição da assinatura continua acessível através de Configurações.
- Removido o seletor manual de tipo de documento dos cartões de ficheiros. A classificação é sempre feita automaticamente pelo sistema.
- Mantidas as ações de ver o original, substituir e remover documentos.


### ALTERAÇÕES v2.0.3 — LOCALIDADE E NORMALIZAÇÃO DO CONTRATO

- Corrigida a extração da localidade da Certidão Permanente para remover contactos telefónicos/fax que apareçam na mesma linha (por exemplo, “LISBOA, Tel. ..., Fax.” passa a “LISBOA”).
- Os campos de empresa, gerente, contacto, telefone, e-mail, morada, código postal e localidade são normalizados para MAIÚSCULAS no formulário e ao guardar os dados.
- Os dados das viaturas (matrícula, marca, modelo, ano e cor) também são normalizados para MAIÚSCULAS.
- O gerador PDF aplica MAIÚSCULAS a todos os valores de texto escritos no contrato, independentemente da origem dos dados.


### ATUALIZAÇÃO 2.0.4
- Os avisos dos campos Matrícula e Modelo deixaram de aparecer por defeito.
- Os avisos só surgem quando a confiança devolvida pelo Tesseract é inferior a 75%.
- Para DUA em PDF, a confiança é recolhida separadamente na zona A-B (matrícula) e na zona D.3 (modelo).
- Para DUA em imagem, é usada a confiança geral da leitura OCR nos dois campos.
- Quando a matrícula não é reconhecida e é criada uma viatura provisória, mantém-se um aviso para permitir a correção manual.
- A importação de listagens de viaturas limpa os dados de confiança OCR e não apresenta avisos de OCR.
- Adicionado o campo IBAN da empresa por baixo da morada/localidade, com gravação, recuperação e normalização automática em maiúsculas.
- A extração automática de IBAN a partir de comprovativos continua não implementada; o novo campo permite introdução manual.


### VERSÃO 2.0.5 — DADOS DO CLIENTE E OCR DE IBAN
- Dados da empresa, morada e dados bancários reunidos num único painel “Dados do Cliente”.
- Uma única linha separadora entre os grupos Dados da empresa, Morada da empresa e Dados bancários.
- Extração automática de IBAN português a partir de texto selecionável ou OCR local de PDF digitalizado.
- Validação do IBAN através do comprimento e do dígito de controlo MOD 97 antes de preencher o campo.
- Correções OCR limitadas a confusões comuns entre letras e algarismos na parte numérica.
- Se não for possível validar o IBAN, o documento fica assinalado para confirmação manual; o campo não é preenchido com um valor duvidoso.
- Todo o processamento continua local, sem envio do documento para serviços externos.

### VERSÃO 2.0.6

- O IBAN extraído preserva os espaçamentos encontrados no documento de origem.
- A confirmação de Limpar dados passou a ser um modal interno da extensão, com identidade visual Cartrack, em vez de uma janela nativa do Chrome.


### VERSÃO 2.0.7

- Adicionada barra de progresso individual abaixo de cada documento importado.
- O progresso acompanha a leitura de páginas PDF, OCR de imagens/PDFs digitalizados e extração de TXT/DOCX.
- Estados finais distinguem concluído, requer confirmação e erro.
