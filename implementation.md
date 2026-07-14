# Plano de Implementação - Soyama Estoque (MVP & Produto Final)

Este documento detalha o planejamento das sprints de desenvolvimento para a plataforma **Soyama Estoque**, dividindo a execução entre a Fase 1 (MVP simplificado em PWA) e a Fase 2 (Produto Final integrado com Firebase).

---

## 1. Cronograma e Fases de Desenvolvimento

```mermaid
gantt
    title Cronograma de Desenvolvimento - Soyama Estoque
    dateFormat  YYYY-MM-DD
    section Fase 1: MVP (PWA Client-Side)
    Sprint 1: Estrutura, Layout & Contratos    :active, 2026-07-15, 7d
    Sprint 2: Entradas/Saídas & Classificação   : 7d
    Sprint 3: Custos, Receitas & Margem         : 7d
    Sprint 4: Cache Offline & Export/Import     : 7d
    section Fase 2: Produto Final (Firebase BaaS)
    Sprint 5: Firebase Setup & Auth             : 2026-08-12, 7d
    Sprint 6: Sincronização & Storage           : 7d
    Sprint 7: Cloud Functions Serverless        : 7d
    Sprint 8: Dashboard Executivo & Go-Live     : 7d
```

---

## 2. Detalhes das Sprints da Fase 1: MVP (PWA - HTML/CSS/JS)

### Sprint 1: Fundação, Design System e Módulo de Contratos
*   **Objetivos**: Estabelecer a interface base do aplicativo, definir a identidade visual com foco no agronegócio e permitir o cadastro local de contratos comerciais.
*   **Tarefas**:
    1.  Criar a estrutura do repositório: `index.html`, `style.css`, `app.js`, `manifest.json` e `sw.js` (Service Worker base).
    2.  Implementar o **Design System** no CSS via variáveis (Custom Properties) utilizando uma paleta agro premium:
        *   Verde soja profundo (marca e cabeçalhos): `#1b4332`
        *   Dourado grão (destaques e status ativos): `#ffb703`
        *   Fundo escuro/claro otimizado para leitura sob a luz do sol (típico de armazéns).
    3.  Desenvolver o formulário e a listagem de **Contratos de Venda** (Comprador, Volume Alvo em Sacas, Preço Unitário, Período de Vigência).
    4.  Configurar a persistência local desses cadastros utilizando **IndexedDB** para suportar armazenamento offline sem quebra de estado.
*   **Entregáveis**: Página inicial funcional, Menu de navegação responsivo e cadastro offline de Contratos operando perfeitamente.

### Sprint 2: Entrada e Saída de Estoques (Classificação e Cargas)
*   **Objetivos**: Viabilizar o registro de entrada de caminhões, calcular descontos padrão de classificação física (umidade/impureza da soja) e associar as saídas físicas aos respectivos contratos.
*   **Tarefas**:
    1.  Desenvolver tela de **Entrada de Cargas** com dados de pesagem (Placa do caminhão, Produtor, Peso Bruto, Tara).
    2.  Implementar motor de cálculo de classificação física (Soja):
        *   Desconto matemático automático para Umidade que exceda o limite comercial de 14%.
        *   Desconto matemático automático para Impurezas que excedam o limite comercial de 1%.
        *   Cálculo do peso líquido final disponível para estoque.
    3.  Desenvolver tela de **Saída de Cargas** (Embarques), exigindo a vinculação obrigatória a um Contrato de Venda ativo criado na Sprint 1.
    4.  Persistir as transações de movimentação física no IndexedDB e atualizar os saldos em tela.
*   **Entregáveis**: Módulo de balança e classificação gerando peso líquido com descontos de grãos e deduzindo saldo do contrato de venda.

### Sprint 3: Gestão Financeira por Contrato (Custos e Receitas)
*   **Objetivos**: Implementar o controle financeiro básico direto, permitindo associar receitas e despesas a cada contrato comercial para apuração de margem.
*   **Tarefas**:
    1.  Criar formulário para lançamento de **Custos Operacionais** associados ao Contrato (Ex: Frete motorista, taxa de classificação de terceiros, corretora de mercadorias, impostos locais).
    2.  Criar formulário para lançamento de **Receitas** associadas ao Contrato (Ex: Adiantamento do comprador, faturamento da Nota Fiscal).
    3.  Desenvolver tela de detalhe financeiro por contrato (Extrato do Contrato):
        *   Comparativo gráfico visual de volume embarcado vs. volume alvo contratado.
        *   Cálculo em tempo real: `Margem Bruta = Receitas Totais - Custos Totais`.
*   **Entregáveis**: Fluxo financeiro integrado permitindo controle da lucratividade por contrato em tempo real na máquina local.

### Sprint 4: Capacidade PWA Completa, Offline e Backup local
*   **Objetivos**: Finalizar a estabilização offline da aplicação e criar um canal de exportação segura de dados em formato legível.
*   **Tarefas**:
    1.  Completar o Service Worker com estratégias de cache offline (`Cache-First` para arquivos estáticos).
    2.  Realizar testes práticos simulando perda total de rede para garantir que os operadores consigam cadastrar dados de balança sem interrupções.
    3.  Desenvolver a funcionalidade de **Exportar Banco de Dados** (Geração de arquivo de backup em JSON ou planilha CSV contendo todas as tabelas do IndexedDB).
    4.  Desenvolver a funcionalidade de **Importar Banco de Dados** (Leitura de arquivos de backup JSON para restaurar os dados em caso de troca ou formatação de dispositivos).
*   **Entregáveis**: Aplicativo PWA instalável, offline-first, com sistema manual de backup/restauração local.

---

## 3. Detalhes das Sprints da Fase 2: Produto Final (Firebase & Cloud Functions)

### Sprint 5: Migração para Cloud Database (Firestore) e Autenticação
*   **Objetivos**: Mudar o paradigma de armazenamento de local para nuvem em tempo real e restringir o acesso apenas a pessoas autorizadas.
*   **Tarefas**:
    1.  Provisionar o ambiente de desenvolvimento do Firebase e conectar as credenciais ao aplicativo.
    2.  Integrar a biblioteca do Firebase SDK (Firestore, Auth) ao front-end.
    3.  Implementar o controle de usuários corporativos com **Firebase Authentication** para os sócios (Adriana, Douglas, Giovani) e funcionários.
    4.  Substituir o motor de persistência local (IndexedDB) pelo **Firestore**, configurando o cache offline nativo oferecido pelo SDK do Firebase.
    5.  Estabelecer as regras de segurança (Firestore Security Rules) definindo que operadores apenas inserem cargas e que somente os sócios-administradores possuem acesso ao financeiro.
*   **Entregáveis**: Login seguro habilitado e sincronização automática de todas as tabelas na nuvem.

### Sprint 6: Anexos de Mídia (Firebase Storage) e Notificações de Carga
*   **Objetivos**: Associar documentos digitalizados às cargas/contratos e facilitar o upload de comprovantes fiscais.
*   **Tarefas**:
    1.  Configurar o **Firebase Storage** com regras de acesso atreladas às contas do Auth.
    2.  Implementar fluxo de upload direto da câmera do smartphone ou arquivos PDF/imagens no desktop para:
        *   Notas Fiscais de transporte e venda.
        *   Tíquetes físicos de balança.
        *   Laudos laboratoriais de classificação de soja.
    3.  Exibir miniaturas e links para download desses anexos diretamente na linha do extrato do contrato e na visualização da carga.
*   **Entregáveis**: Salvamento em nuvem de laudos, comprovantes e PDFs associados a cada movimentação financeira e física.

### Sprint 7: Processamento de Negócios com Cloud Functions (Serverless)
*   **Objetivos**: Desacoplar cálculos complexos e garantir a segurança lógica de transações sensíveis fora da interface client-side.
*   **Tarefas**:
    1.  Inicializar o ambiente de **Cloud Functions** do Firebase (Node.js/TypeScript).
    2.  Desenvolver triggers no Firestore:
        *   `onWrite` de despesas/receitas: recalcula a margem do contrato no servidor, atualizando um documento sumarizado para carregamento instantâneo do dashboard.
        *   `onCreate` de saídas de grãos: valida automaticamente se o contrato de destino tem saldo físico disponível, gerando alertas se houver sobrecarga de volume.
    3.  Implementar função para encerramento automático de vigência de contratos baseados na data local de Sorriso/MT.
*   **Entregáveis**: Motor serverless executando reconciliação financeira e física com segurança e integridade transacional.

### Sprint 8: Dashboard Analítico, Relatórios Executivos em PDF e Deploy
*   **Objetivos**: Prover a visão analítica para tomada de decisões executivas dos sócios e efetuar o lançamento final da plataforma.
*   **Tarefas**:
    1.  Criar o painel executivo com gráficos analíticos detalhados (ex: variação de preços, despesas acumuladas por tipo, e projeções de fluxo de caixa contratual).
    2.  Implementar Cloud Function com biblioteca de PDF para gerar um relatório consolidado de margem de contratos, formatado e pronto para compartilhamento via e-mail ou WhatsApp.
    3.  Configurar domínio customizado da Soyama Agrícola no **Firebase Hosting** e rodar o deploy final de produção.
    4.  Homologar o fluxo completo fim a fim com a equipe de campo e os sócios Douglas, Giovani e Adriana.
*   **Entregáveis**: Plataforma Soyama Estoque publicada e operante, integrada com dados em nuvem, controle de permissões e relatórios executivos.

---

## 4. Estrutura de Gestão de Riscos

| Risco Técnico/Operacional | Probabilidade | Impacto | Ação de Mitigação |
| :--- | :--- | :--- | :--- |
| **Falta de conexão estável de internet no armazém** | Alta | Alto | O Firestore possui persistência offline nativa configurável. Se o operador estiver sem rede, o SDK enfileira as escritas localmente e sincroniza assim que reestabelecer o sinal de rede. |
| **Exposição de dados sensíveis de lucro de contratos** | Média | Altíssimo | Regras rígidas de segurança no Firebase (Security Rules) que barram a leitura de coleções de custos e faturamento para operadores não administradores. |
| **Erro humano no preenchimento de pesagem bruta/tara** | Média | Médio | Validações no front-end que impedem que a tara seja maior que o peso bruto e alarmes visuais em caso de desvios padrão (ex: peso líquido anormal para o caminhão). |
