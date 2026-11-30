# CARTRACK DOCUMENT WORKSPACE — v2.0.3

## INSTALAÇÃO / ATUALIZAÇÃO

1. Extrai o ZIP para uma pasta.
2. No Chrome, acede a `chrome://extensions` e ativa o **Modo de programador**.
3. Clica em **Carregar expandida** e seleciona a pasta extraída.
4. Para atualizar uma versão existente, substitui os ficheiros antigos pelos novos e clica em **Recarregar** na extensão.

## UTILIZAÇÃO

1. Clica no ícone da extensão para abrir o painel lateral.
2. Escolhe o tipo de proposta e preenche os dados do cliente.
3. Ajusta os serviços, preços e sub-pontos.
4. Para adicionar um serviço predefinido, seleciona-o diretamente no menu suspenso. A linha é adicionada automaticamente.
5. Clica em **Pré-visualizar proposta** para consultar o documento antes de o gerar.
6. Clica em **Gerar documento Word preenchido** para descarregar o ficheiro DOCX.

## ALTERAÇÕES v1.9.0

- Adicionado botão de configuração (⚙) junto ao logótipo CARTRACK para editar os dados da assinatura.
- A edição da assinatura permite atualizar o nome e o número de telemóvel.
- O endereço de e-mail é gerado automaticamente com base no nome introduzido.
- Removida a necessidade de apresentar permanentemente a secção de configuração da assinatura.
- O tratamento da saudação passou a ser totalmente automático, sem necessidade de seleção manual no painel.
- Driver ID passa a aparecer como primeira opção no menu de serviços predefinidos.
- Removida a opção inicial "Seleciona um serviço…" do menu suspenso.
- Melhorada a organização e documentação interna do código.

## ALTERAÇÕES v1.8.0 — MODELOS VISION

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

## ALTERAÇÕES v1.7.0

- Ao adicionar Inibição de arranque, o Driver ID é incluído automaticamente caso ainda não exista na lista.
- Lembretes e Formação da Plataforma ficam sempre nas duas últimas linhas, por esta ordem.
- Novos serviços são posicionados após Sistema Base/Ligação CAN-BUS e antes das duas linhas finais.

## ALTERAÇÕES v1.5

- Removido o modelo de proposta Driver ID.
- Removido o serviço pronto Driver ID. A Inibição de arranque mantém a indicação de que requer Driver ID.
- A seleção de um serviço pronto no menu suspenso adiciona-o automaticamente; removido o botão de confirmação.
- Removidos os botões e a funcionalidade de exportação PDF da extensão e da pré-visualização.

## ALTERAÇÕES v1.4

- Valores numéricos e ofertas centrados horizontal e verticalmente nas células da tabela.
- Notas adicionais iniciadas por * são retiradas da tabela e apresentadas num parágrafo imediatamente abaixo, em fonte 10 pt.
- Nomes dos modelos simplificados no seletor (sem as indicações "sem CAN-BUS" / "exige CAN-BUS").
- Máquinas usa a linha unificada "Sistema Base + Ligação CAN-BUS – Localização + Controlo de abastecimentos" a 11,00 €.
- Serviços prontos: Imobilização remota (0,00 € mensal / 100,00 € instalação) e Inibição de arranque.

## PRIVACIDADE

Os dados das propostas e a configuração da assinatura continuam guardados localmente no Chrome, através do armazenamento local da extensão.

## ALTERAÇÕES v2.0.0 — WORKSPACE E EXPERIÊNCIA DOCUMENTAL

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

## LIMITAÇÕES CONHECIDAS DA VERSÃO 2.0.3

- O comprovativo de IBAN pode ser classificado automaticamente, mas a extração automática de titular/IBAN/banco ainda não existe.
- O módulo de contratos existente contém um registo e um gerador PDF parcialmente preparados, mas não está ligado à interface. O esquema de campos atual não corresponde integralmente aos campos reais do PDF. Por segurança, esta atualização não ativa uma geração de contratos que poderia preencher campos errados.
- O template de contrato fornecido é PDF editável; não existe neste pacote um template Word de contrato.
- A revisão de dados ainda utiliza os campos existentes no formulário do contrato. Não existe ainda um painel unificado de proveniência por campo, comparação entre documentos, nem destaque das zonas de origem.
- A extensão continua a utilizar o Chrome Side Panel; não foi criada uma página workspace separada.
- O dashboard mostra o estado dos módulos, não um histórico persistente de processos individuais.

Os documentos selecionados são processados localmente pelo código da extensão. A lista e os estados dos ficheiros permanecem em memória durante a sessão; os bytes dos documentos não são guardados no chrome.storage.local.


## ALTERAÇÕES v2.0.1 — IDENTIDADE CARTRACK E IDENTIFICAÇÃO AUTOMÁTICA

- Acentos visuais da interface uniformizados com o laranja Cartrack, incluindo navegação, botões, foco dos campos e área de carregamento documental.
- Removido o botão de engrenagem duplicado junto ao logótipo. A edição da assinatura continua acessível através de Configurações.
- Removido o seletor manual de tipo de documento dos cartões de ficheiros. A classificação é sempre feita automaticamente pelo sistema.
- Mantidas as ações de ver o original, substituir e remover documentos.


## ALTERAÇÕES v2.0.3 — LOCALIDADE E NORMALIZAÇÃO DO CONTRATO

- Corrigida a extração da localidade da Certidão Permanente para remover contactos telefónicos/fax que apareçam na mesma linha (por exemplo, “LISBOA, Tel. ..., Fax.” passa a “LISBOA”).
- Os campos de empresa, gerente, contacto, telefone, e-mail, morada, código postal e localidade são normalizados para MAIÚSCULAS no formulário e ao guardar os dados.
- Os dados das viaturas (matrícula, marca, modelo, ano e cor) também são normalizados para MAIÚSCULAS.
- O gerador PDF aplica MAIÚSCULAS a todos os valores de texto escritos no contrato, independentemente da origem dos dados.


ATUALIZAÇÃO 2.0.4
-----------------
- Os avisos dos campos Matrícula e Modelo deixaram de aparecer por defeito.
- Os avisos só surgem quando a confiança devolvida pelo Tesseract é inferior a 75%.
- Para DUA em PDF, a confiança é recolhida separadamente na zona A-B (matrícula) e na zona D.3 (modelo).
- Para DUA em imagem, é usada a confiança geral da leitura OCR nos dois campos.
- Quando a matrícula não é reconhecida e é criada uma viatura provisória, mantém-se um aviso para permitir a correção manual.
- A importação de listagens de viaturas limpa os dados de confiança OCR e não apresenta avisos de OCR.
- Adicionado o campo IBAN da empresa por baixo da morada/localidade, com gravação, recuperação e normalização automática em maiúsculas.
- A extração automática de IBAN a partir de comprovativos continua não implementada; o novo campo permite introdução manual.


VERSÃO 2.0.5 — DADOS DO CLIENTE E OCR DE IBAN
- Dados da empresa, morada e dados bancários reunidos num único painel “Dados do Cliente”.
- Uma única linha separadora entre os grupos Dados da empresa, Morada da empresa e Dados bancários.
- Extração automática de IBAN português a partir de texto selecionável ou OCR local de PDF digitalizado.
- Validação do IBAN através do comprimento e do dígito de controlo MOD 97 antes de preencher o campo.
- Correções OCR limitadas a confusões comuns entre letras e algarismos na parte numérica.
- Se não for possível validar o IBAN, o documento fica assinalado para confirmação manual; o campo não é preenchido com um valor duvidoso.
- Todo o processamento continua local, sem envio do documento para serviços externos.
\nVersão 2.0.6\n- O IBAN extraído preserva os espaçamentos encontrados no documento de origem.\n- A confirmação de Limpar dados passou a ser um modal interno da extensão, com identidade visual Cartrack, em vez de uma janela nativa do Chrome.\n

VERSÃO 2.0.7
- Adicionada barra de progresso individual abaixo de cada documento importado.
- O progresso acompanha a leitura de páginas PDF, OCR de imagens/PDFs digitalizados e extração de TXT/DOCX.
- Estados finais distinguem concluído, requer confirmação e erro.
