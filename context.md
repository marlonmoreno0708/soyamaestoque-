# Contexto e Arquitetura - Plataforma Soyama Estoque

Este documento estabelece o alinhamento estratégico, o contexto operacional da **Soyama Agrícola** e a arquitetura técnica recomendada para o desenvolvimento da plataforma de gestão física e financeira de estoques, progredindo de um MVP (Produto Mínimo Viável) offline-first para um produto final robusto e escalável.

---

## 1. Contexto do Negócio e Domínio da Empresa

A **Soyama Agrícola Comércio e Exportação de Grãos LTDA** (CNPJ: 28.475.043/0001-42), fundada em 2017 e localizada em **Sorriso - Mato Grosso** (polo mundial da produção de soja), atua principalmente no comércio atacadista de soja e na corretagem de contratos de mercadorias. Seus sócios-administradores são **Adriana Neves Pereira**, **Douglas Gewehr** e **Giovani Amaral**.

### O Desafio de Negócio
No comércio de grãos, a lucratividade é altamente volátil e depende do controle rigoroso de duas frentes:
1. **Fluxo Físico (Estoque)**: Entrada e saída de cargas de soja em caminhões. Cada entrada sofre classificação física (umidade, impurezas, avariados) que resulta em descontos no peso bruto para definir o peso líquido real do grão. A quebra técnica e a armazenagem também afetam a quantidade física do produto.
2. **Fluxo Financeiro (Contratos)**: Um contrato de venda estabelece um volume alvo (ex: sacas ou toneladas), um preço fixado e um período de vigência. Para realizar esse contrato, a empresa incorre em custos operacionais e logísticos de execução (fretes, classificação, taxas de corretagem, custos de armazenagem, royalties/sementes e impostos) e gera receitas (adiantamentos e faturamento final). 

A plataforma Soyama Estoque solucionará a centralização e conciliação desses fluxos, permitindo que a administração saiba, em tempo real, o saldo físico dos estoques e a **margem de lucro real de cada contrato de venda** dentro do seu período vigente.

---

## 2. Arquitetura da Fase 1: MVP (PWA Offline-First)

### Objetivos do MVP
- **Simplicidade e Agilidade**: Validar a usabilidade no campo/armazém sem dependência inicial de uma infraestrutura de nuvem complexa.
- **Funcionamento Offline**: Armazéns de grãos frequentemente têm conectividade de internet instável. A aplicação deve permitir registro de pesagens e despesas sem conexão.
- **Baixo Custo**: Stack 100% client-side rodando no navegador ou instalada como aplicativo (PWA).

### Stack Tecnológica
- **Estrutura**: HTML5 Semântico para máxima acessibilidade e indexação local de elementos.
- **Estilização**: CSS3 Moderno com uso de Variáveis CSS (Custom Properties) para criar uma identidade visual premium inspirada no agronegócio (tons verdes terrosos, dourados para grãos, cinzas e brancos de alta legibilidade, com transições suaves e suporte a modo escuro/claro).
- **Lógica e Estado**: Vanilla Javascript (ES6+) assíncrono para manipulação da interface e cálculos matemáticos.
- **Persistência de Dados**: **IndexedDB** como banco de dados local no navegador do dispositivo para armazenar estruturas complexas de registros de estoque e contratos. O **LocalStorage** será usado apenas para preferências leves do usuário.
- **Capacidades PWA**:
  - `service-worker.js`: Para cachear os arquivos estáticos (HTML, CSS, JS) e permitir que a aplicação carregue e funcione sem conexão à internet.
  - `manifest.json`: Permite que o usuário instale o app no smartphone ou computador, aparecendo na tela inicial com ícone dedicado e tela de carregamento integrada.
  - **Sincronização de Dados**: Um módulo de exportação e importação de backups em formato JSON/CSV para segurança física dos dados antes do envio automático para a nuvem.

### Fluxo de Dados no MVP

```mermaid
graph TD
    A[Usuário/Operador] --> B[Interface PWA]
    B -->|Grava Entradas/Saídas/Custos| C[(IndexedDB - Local)]
    B -->|Offline Cache| D[Service Worker]
    C -->|Exportação Manual| E[Arquivo JSON/CSV]
    E -->|Importação em outro dispositivo| C
```

---

## 3. Arquitetura da Fase 2: Produto Final (Firebase + Cloud Functions)

### Objetivos do Produto Final
- **Sincronização Multi-Dispositivo**: Compartilhamento instantâneo de dados entre operadores no armazém e os sócios-administradores no escritório.
- **Controle de Acesso (Segurança)**: Autenticação de usuários com permissões específicas (ex: apenas sócios veem margens financeiras completas; operadores cadastram pesagens).
- **Processamento no Servidor**: Automação de fechamento de contratos, geração de PDFs formatados e alertas de divergências por Cloud Functions.
- **Integração**: Possibilidade de integrar com APIs externas (ex: cotação de dólar, preço da soja na CBOT, sistemas fiscais).

### Stack Tecnológica
- **Front-End**: Evolução do PWA criado no MVP, mantendo a leveza e a experiência offline, porém substituindo o mecanismo de persistência local puro pela biblioteca do Firebase SDK.
- **Backend-as-a-Service (BaaS)**: **Firebase**
  - **Firebase Authentication**: Gestão segura de acessos (login com e-mail/senha e autenticação corporativa).
  - **Cloud Firestore**: Banco de dados NoSQL baseado em documentos. Utiliza sincronização em tempo real (WebSockets/gRPC) e possui cache offline nativo embutido no SDK, o que mantém a capacidade offline do MVP de forma automática.
  - **Firebase Storage**: Repositório de arquivos para guardar imagens/PDFs de Notas Fiscais (NFs), contratos assinados e laudos de classificação de grãos.
  - **Firebase Hosting**: Hospedagem global rápida com SSL automático para o PWA.
- **Processamento Serverless**: **Cloud Functions** (Node.js/TypeScript). Utilizado para regras de negócios críticas:
  - Consolidar custos e receitas de forma assíncrona para evitar gargalos no front-end.
  - Fechar financeiramente os contratos no final da vigência, impedindo modificações retroativas.
  - Emitir relatórios semanais automatizados para os sócios por e-mail ou gatilhos de WhatsApp.

### Fluxo de Dados e Segurança no Produto Final

```mermaid
graph TD
    A[Operador de Campo] -->|Cadastra Cargas| B[PWA / Firebase Client SDK]
    C[Administrador - Adriana/Douglas/Giovani] -->|Acompanha Financeiro| B
    B -->|Sincronização Tempo Real / Regras de Acesso| D[(Cloud Firestore)]
    B -->|Upload de NFs/Laudos| E[(Firebase Storage)]
    D -->|Gatilhos de Gravação| F[Cloud Functions]
    F -->|Cálculo de Margem Consolidada| D
    F -->|Geração de PDF Relatório| E
```

---

## 4. Estrutura e Modelagem de Dados Sugerida (Firestore / JSON)

Abaixo está o esquema NoSQL proposto para suportar a plataforma, compatível tanto com o IndexedDB do MVP quanto com o Firestore do Produto Final.

### Coleção / Tabela: `contracts` (Contratos de Venda)
Armazena os contratos comerciais que orientam as saídas físicas e financeiras.
```json
{
  "id": "CONTRATO-2026-001",
  "numeroContrato": "2026/001",
  "comprador": "Cargill Agricola S.A.",
  "volumeAcordadoSacas": 10000,
  "precoPorSaca": 135.50,
  "moeda": "BRL",
  "dataInicio": "2026-07-01",
  "dataFim": "2026-12-31",
  "status": "ATIVO", // ATIVO, CONCLUIDO, CANCELADO
  "observacoes": "Entrega FOB no Porto de Miritituba/PA"
}
```

### Coleção / Tabela: `stock_entries` (Entradas de Grãos - Compras/Depósitos)
Registra a entrada de soja para processamento e vinculação física aos saldos.
```json
{
  "id": "ENT-99827",
  "dataHora": "2026-07-14T14:30:00-04:00",
  "produtor": "Fazenda Rio Bonito",
  "placaVeiculo": "RVD3I88",
  "pesoBrutoKG": 40500,
  "taraKG": 14200,
  "classificacao": {
    "umidadePercentual": 15.2, // Limite padrão 14% -> Desconto de peso
    "impurezaPercentual": 2.5,  // Limite padrão 1% -> Desconto de peso
    "avariadosPercentual": 8.0  // Descontos adicionais por avaria
  },
  "pesoLiquidoCalculadoKG": 25800, // Calculado via fórmula comercial
  "contratoCompraAssociado": "COMPRA-2026-05", // Se houver contrato de compra fixado
  "status": "PROCESSADO"
}
```

### Coleção / Tabela: `stock_exits` (Saídas de Grãos - Entregas dos Contratos)
Registra as retiradas de estoque vinculadas aos contratos de venda.
```json
{
  "id": "SAI-11029",
  "dataHora": "2026-07-15T09:15:00-04:00",
  "contratoVendaId": "CONTRATO-2026-001", // Vinculação obrigatória ao contrato de venda
  "placaVeiculo": "KPB9A22",
  "transportadora": "TransSorriso LTDA",
  "numeroNotaFiscal": "44892",
  "pesoBrutoKG": 42000,
  "taraKG": 14100,
  "pesoLiquidoKG": 27900,
  "status": "EMBARCADO"
}
```

### Coleção / Tabela: `financial_transactions` (Receitas e Custos por Contrato)
Toda transação financeira direta de um contrato de venda (seja custo ou receita).
```json
{
  "id": "FIN-5582",
  "contratoVendaId": "CONTRATO-2026-001",
  "tipo": "DESPESA", // DESPESA ou RECEITA
  "categoria": "FRETE", // FRETE, CORRETAGEM, CLASSIFICACAO, IMPOSTO, ADIANTAMENTO, FATURAMENTO
  "valor": 4500.00,
  "dataVencimento": "2026-07-20",
  "dataPagamento": "2026-07-19",
  "descricao": "Frete interestadual Sorriso - Miritituba, Placa KPB9A22",
  "anexoUrl": "path/in/storage/comprovante_frete_44892.pdf"
}
```

---

## 5. Regras de Negócio Fundamentais para Desenvolvimento

1. **Cálculo do Peso Líquido Comercial (Soja)**:
   - A soja padrão de mercado deve ter no máximo 14% de umidade e 1% de impurezas.
   - Qualquer percentual excedente deve gerar um desconto matemático proporcional sobre o peso líquido (Peso Bruto - Tara).
   - O MVP deve implementar a fórmula padrão da CONAB para descontos de umidade e impureza.
2. **Vigência do Contrato**:
   - Lançamentos financeiros só podem ser vinculados a contratos cujo status seja `ATIVO` e cuja data de lançamento esteja dentro do intervalo de `dataInicio` e `dataFim`.
3. **Consolidação Financeira**:
   - `Margem Bruta do Contrato = Receita Total (Faturamento + Adiantamentos) - Custos Totais (Frete + Corretagem + Classificação + Impostos + Custo de Aquisição Física)`.
   - Essa consolidação precisa ser visível de forma sintética (card de resumo) e analítica (extrato financeiro do contrato).
