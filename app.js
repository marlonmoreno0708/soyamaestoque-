// Soyama Estoque MVP - Core Engine
// Persistência com IndexedDB & Controle de Lote e Contratos

const DB_NAME = 'SoyamaEstoqueDB';
const DB_VERSION = 1;
let db = null;

// Inicialização da Aplicação
document.addEventListener('DOMContentLoaded', () => {
  initDB()
    .then(() => {
      registerServiceWorker();
      setupNavigation();
      setupEventListeners();
      checkOnlineStatus();
      refreshAllData();
    })
    .catch(error => {
      console.error("Falha ao inicializar o banco de dados:", error);
      alert("Erro ao carregar banco de dados local. Os dados podem não ser salvos.");
    });
});

// Registra Service Worker para PWA
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('Service Worker registrado com sucesso:', reg.scope))
      .catch(err => console.warn('Falha ao registrar Service Worker:', err));
  }
}

// Inicialização do IndexedDB
function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => reject(event.target.error);

    request.onsuccess = (event) => {
      db = event.target.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // Store para Contratos de Venda
      if (!database.objectStoreNames.contains('contracts')) {
        database.createObjectStore('contracts', { keyPath: 'id' });
      }
      
      // Store para Cargas de Entrada (Físico)
      if (!database.objectStoreNames.contains('stock_entries')) {
        database.createObjectStore('stock_entries', { keyPath: 'id' });
      }

      // Store para Cargas de Saída (Físico vinculado ao contrato)
      if (!database.objectStoreNames.contains('stock_exits')) {
        database.createObjectStore('stock_exits', { keyPath: 'id' });
      }

      // Store para Transações Financeiras (Custos e Receitas)
      if (!database.objectStoreNames.contains('financial_transactions')) {
        database.createObjectStore('financial_transactions', { keyPath: 'id' });
      }
    };
  });
}

// Métodos de Banco de Dados Genéricos (CRUD)
function getAllFromStore(storeName) {
  return new Promise((resolve, reject) => {
    if (!db) return reject("Database não inicializado.");
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveToStore(storeName, data) {
  return new Promise((resolve, reject) => {
    if (!db) return reject("Database não inicializado.");
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(data);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteFromStore(storeName, id) {
  return new Promise((resolve, reject) => {
    if (!db) return reject("Database não inicializado.");
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Controle de Navegação SPA
function setupNavigation() {
  const tabs = document.querySelectorAll('.nav-tab');
  const sections = document.querySelectorAll('.view-section');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetSection = tab.dataset.section;

      tabs.forEach(t => t.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));

      tab.classList.add('active');
      const targetEl = document.getElementById(targetSection);
      if (targetEl) {
        targetEl.classList.add('active');
      }

      // Ações adicionais dependendo da aba carregada
      if (targetSection === 'dashboard') {
        refreshDashboard();
      } else if (targetSection === 'contracts') {
        refreshContractsList();
      } else if (targetSection === 'stock') {
        refreshStockLists();
      } else if (targetSection === 'financial') {
        refreshFinancialList();
      }
    });
  });
}

// Configuração de Listeners Globais e de Modais
function setupEventListeners() {
  // Modais trigger
  setupModal('btn-new-contract', 'modal-contract');
  setupModal('btn-new-entry', 'modal-entry');
  setupModal('btn-new-exit', 'modal-exit');
  setupModal('btn-new-finance', 'modal-finance');

  // Submissão de Formulários
  document.getElementById('form-contract').addEventListener('submit', handleContractSubmit);
  document.getElementById('form-entry').addEventListener('submit', handleEntrySubmit);
  document.getElementById('form-exit').addEventListener('submit', handleExitSubmit);
  document.getElementById('form-finance').addEventListener('submit', handleFinanceSubmit);

  // Classificação em Tempo Real no form de Entrada (Visual)
  const inputBruto = document.getElementById('entry-bruto');
  const inputTara = document.getElementById('entry-tara');
  const inputUmidade = document.getElementById('entry-umidade');
  const inputImpureza = document.getElementById('entry-impureza');
  
  const updateLiquidoPreview = () => {
    const bruto = parseFloat(inputBruto.value) || 0;
    const tara = parseFloat(inputTara.value) || 0;
    const umidade = parseFloat(inputUmidade.value) || 0;
    const impureza = parseFloat(inputImpureza.value) || 0;
    
    if (bruto > tara) {
      const calc = calcularDescontoSoja(bruto - tara, umidade, impureza);
      document.getElementById('entry-liquido-preview').textContent = 
        `${calc.liquidoComercial.toLocaleString('pt-BR')} kg (Descontos: ${calc.descontoTotal.toLocaleString('pt-BR')} kg)`;
    } else {
      document.getElementById('entry-liquido-preview').textContent = "0 kg";
    }
  };

  inputBruto.addEventListener('input', updateLiquidoPreview);
  inputTara.addEventListener('input', updateLiquidoPreview);
  inputUmidade.addEventListener('input', updateLiquidoPreview);
  inputImpureza.addEventListener('input', updateLiquidoPreview);

  // Botões de Exportar e Importar Backup
  document.getElementById('btn-export-backup').addEventListener('click', exportBackup);
  document.getElementById('file-import-backup').addEventListener('change', importBackup);
}

// Lógica Genérica para abrir e fechar modais
function setupModal(triggerBtnId, modalId) {
  const btn = document.getElementById(triggerBtnId);
  const modal = document.getElementById(modalId);
  const closeBtn = modal.querySelector('.btn-close-modal');

  if (btn) {
    btn.addEventListener('click', () => {
      // Pré-carregar seleções em formulários se necessário (ex: carregar contratos no select)
      if (modalId === 'modal-exit' || modalId === 'modal-finance') {
        populateContractSelects();
      }
      modal.classList.add('active');
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => modal.classList.remove('active'));
  }

  // Fecha clicando fora
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.remove('active');
    }
  });
}

// Preenche os seletores HTML de contrato com dados do IndexedDB
function populateContractSelects() {
  getAllFromStore('contracts').then(contracts => {
    const activeContracts = contracts.filter(c => c.status === 'ATIVO');
    const selects = [
      document.getElementById('exit-contrato'),
      document.getElementById('finance-contrato')
    ];

    selects.forEach(select => {
      if (select) {
        select.innerHTML = '<option value="">Selecione um contrato...</option>';
        activeContracts.forEach(c => {
          select.innerHTML += `<option value="${c.id}">${c.numeroContrato} - ${c.comprador}</option>`;
        });
      }
    });
  });
}

// Status de Conexão Online/Offline
function checkOnlineStatus() {
  const updateStatus = () => {
    if (navigator.onLine) {
      document.body.classList.remove('offline-mode');
    } else {
      document.body.classList.add('offline-mode');
    }
  };
  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  updateStatus();
}

// --- CÁLCULOS AGRÍCOLAS (Classificação da Soja - Padrão CONAB) ---
// Regra:
// Umidade padrão: 14%. Desconto umidade = Peso * (Umidade - 14) / 100 se umidade > 14%
// Impureza padrão: 1%. Desconto impureza = Peso * (Impureza - 1) / 100 se impureza > 1%
function calcularDescontoSoja(pesoLíquidoFisico, umidade, impureza) {
  let pesoApósImpurezas = pesoLíquidoFisico;
  let descontoImpureza = 0;
  let descontoUmidade = 0;

  // 1. Desconto de Impurezas (Abaixo de 1% não desconta; acima, abate-se a diferença em peso)
  if (impureza > 1) {
    const taxaDesconto = (impureza - 1) / 100;
    descontoImpureza = pesoLíquidoFisico * taxaDesconto;
    pesoApósImpurezas = pesoLíquidoFisico - descontoImpureza;
  }

  // 2. Desconto de Umidade (Abaixo de 14% não desconta; acima, aplica fórmula de secagem física)
  // Fórmula padrão CONAB/Comercial: Peso Seco = Peso Umido * (100 - U_atual) / (100 - U_desejada)
  if (umidade > 14) {
    const pesoSecoComercial = pesoApósImpurezas * (100 - umidade) / (100 - 14);
    descontoUmidade = pesoApósImpurezas - pesoSecoComercial;
  }

  const descontoTotal = descontoImpureza + descontoUmidade;
  const liquidoComercial = pesoLíquidoFisico - descontoTotal;

  return {
    descontoImpureza: Math.round(descontoImpureza),
    descontoUmidade: Math.round(descontoUmidade),
    descontoTotal: Math.round(descontoTotal),
    liquidoComercial: Math.round(liquidoComercial)
  };
}

// --- CONTROLE DE SUBMISSÃO DE FORMULÁRIOS ---

function handleContractSubmit(e) {
  e.preventDefault();
  const id = 'CON-' + Date.now();
  const data = {
    id: id,
    numeroContrato: document.getElementById('contract-numero').value,
    comprador: document.getElementById('contract-comprador').value,
    volumeAcordadoSacas: parseInt(document.getElementById('contract-volume').value) || 0,
    precoPorSaca: parseFloat(document.getElementById('contract-preco').value) || 0,
    dataInicio: document.getElementById('contract-inicio').value,
    dataFim: document.getElementById('contract-fim').value,
    status: 'ATIVO',
    observacoes: document.getElementById('contract-obs').value
  };

  saveToStore('contracts', data)
    .then(() => {
      document.getElementById('modal-contract').classList.remove('active');
      document.getElementById('form-contract').reset();
      refreshAllData();
    })
    .catch(err => alert("Erro ao salvar contrato: " + err));
}

function handleEntrySubmit(e) {
  e.preventDefault();
  const id = 'ENT-' + Date.now();
  const bruto = parseFloat(document.getElementById('entry-bruto').value) || 0;
  const tara = parseFloat(document.getElementById('entry-tara').value) || 0;
  const umidade = parseFloat(document.getElementById('entry-umidade').value) || 0;
  const impureza = parseFloat(document.getElementById('entry-impureza').value) || 0;

  const pesoFisico = bruto - tara;
  const calc = calcularDescontoSoja(pesoFisico, umidade, impureza);

  const data = {
    id: id,
    dataHora: new Date().toISOString(),
    produtor: document.getElementById('entry-produtor').value,
    placaVeiculo: document.getElementById('entry-placa').value.toUpperCase(),
    pesoBrutoKG: bruto,
    taraKG: tara,
    classificacao: {
      umidadePercentual: umidade,
      impurezaPercentual: impureza
    },
    pesoLiquidoCalculadoKG: calc.liquidoComercial,
    descontoImpurezaKG: calc.descontoImpureza,
    descontoUmidadeKG: calc.descontoUmidade,
    status: 'PROCESSADO'
  };

  saveToStore('stock_entries', data)
    .then(() => {
      document.getElementById('modal-entry').classList.remove('active');
      document.getElementById('form-entry').reset();
      document.getElementById('entry-liquido-preview').textContent = "0 kg";
      refreshAllData();
    })
    .catch(err => alert("Erro ao salvar entrada: " + err));
}

function handleExitSubmit(e) {
  e.preventDefault();
  const id = 'SAI-' + Date.now();
  const bruto = parseFloat(document.getElementById('exit-bruto').value) || 0;
  const tara = parseFloat(document.getElementById('exit-tara').value) || 0;
  const pesoLiquido = bruto - tara;

  const data = {
    id: id,
    dataHora: new Date().toISOString(),
    contratoVendaId: document.getElementById('exit-contrato').value,
    placaVeiculo: document.getElementById('exit-placa').value.toUpperCase(),
    transportadora: document.getElementById('exit-transportadora').value,
    numeroNotaFiscal: document.getElementById('exit-nf').value,
    pesoBrutoKG: bruto,
    taraKG: tara,
    pesoLiquidoKG: pesoLiquido,
    status: 'EMBARCADO'
  };

  saveToStore('stock_exits', data)
    .then(() => {
      document.getElementById('modal-exit').classList.remove('active');
      document.getElementById('form-exit').reset();
      refreshAllData();
    })
    .catch(err => alert("Erro ao salvar saída: " + err));
}

function handleFinanceSubmit(e) {
  e.preventDefault();
  const id = 'FIN-' + Date.now();
  const data = {
    id: id,
    contratoVendaId: document.getElementById('finance-contrato').value,
    tipo: document.getElementById('finance-tipo').value,
    categoria: document.getElementById('finance-categoria').value,
    valor: parseFloat(document.getElementById('finance-valor').value) || 0,
    dataVencimento: document.getElementById('finance-vencimento').value,
    dataPagamento: document.getElementById('finance-pagamento').value || null,
    descricao: document.getElementById('finance-descricao').value
  };

  saveToStore('financial_transactions', data)
    .then(() => {
      document.getElementById('modal-finance').classList.remove('active');
      document.getElementById('form-finance').reset();
      refreshAllData();
    })
    .catch(err => alert("Erro ao salvar transação financeira: " + err));
}

// --- ATUALIZAÇÃO E RENDERIZAÇÃO DAS TELAS ---

function refreshAllData() {
  refreshDashboard();
  refreshContractsList();
  refreshStockLists();
  refreshFinancialList();
}

function refreshDashboard() {
  Promise.all([
    getAllFromStore('contracts'),
    getAllFromStore('stock_entries'),
    getAllFromStore('stock_exits'),
    getAllFromStore('financial_transactions')
  ]).then(([contracts, entries, exits, financial]) => {
    // 1. Calcular Saldo de Estoque Físico Disponível
    // Estoque Físico = Entradas Líquidas - Saídas Físicas
    const totalEntradasKG = entries.reduce((acc, curr) => acc + curr.pesoLiquidoCalculadoKG, 0);
    const totalSaidasKG = exits.reduce((acc, curr) => acc + curr.pesoLiquidoKG, 0);
    const estoqueFisicoKG = totalEntradasKG - totalSaidasKG;

    document.getElementById('dash-estoque-fisico').textContent = 
      `${(estoqueFisicoKG / 1000).toFixed(1)} t`;
    document.getElementById('dash-estoque-sub').textContent = 
      `Entradas: ${(totalEntradasKG / 1000).toFixed(1)} t | Saídas: ${(totalSaidasKG / 1000).toFixed(1)} t`;

    // 2. Faturamento Estimado (Baseado nos Contratos de Venda Ativos)
    // Mostramos a receita acumulada real vs a despesa
    const receitasReais = financial.filter(f => f.tipo === 'RECEITA').reduce((acc, curr) => acc + curr.valor, 0);
    const despesasReais = financial.filter(f => f.tipo === 'DESPESA').reduce((acc, curr) => acc + curr.valor, 0);
    
    // Lucro bruto estimado do portfólio físico entregue
    // Para saídas entregues, temos um preço em contrato
    let receitaPrevistaEmbarques = 0;
    exits.forEach(exit => {
      const contrato = contracts.find(c => c.id === exit.contratoVendaId);
      if (contrato) {
        // Peso Líquido KG convertido para sacas (60kg por saca)
        const sacas = exit.pesoLiquidoKG / 60;
        receitaPrevistaEmbarques += sacas * contrato.precoPorSaca;
      }
    });

    document.getElementById('dash-receita-real').textContent = 
      `R$ ${receitasReais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('dash-despesa-real').textContent = 
      `R$ ${despesasReais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    const saldoFinanceiro = receitasReais - despesasReais;
    const dashMargem = document.getElementById('dash-margem-financeira');
    dashMargem.textContent = 
      `R$ ${saldoFinanceiro.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    if (saldoFinanceiro >= 0) {
      dashMargem.style.color = 'var(--success)';
    } else {
      dashMargem.style.color = 'var(--danger)';
    }

    // 3. Progresso dos Contratos Recentes no Dashboard
    const dashboardContratosTbody = document.getElementById('dashboard-contratos-recentes');
    if (dashboardContratosTbody) {
      dashboardContratosTbody.innerHTML = '';
      if (contracts.length === 0) {
        dashboardContratosTbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Nenhum contrato cadastrado.</td></tr>';
        return;
      }

      contracts.slice(-5).forEach(c => {
        const saidasDoContrato = exits.filter(e => e.contratoVendaId === c.id);
        const volumeEntregueKG = saidasDoContrato.reduce((acc, curr) => acc + curr.pesoLiquidoKG, 0);
        const volumeEntregueSacas = volumeEntregueKG / 60;
        const percentual = Math.min(100, (volumeEntregueSacas / c.volumeAcordadoSacas) * 100);

        dashboardContratosTbody.innerHTML += `
          <tr>
            <td><strong>${c.numeroContrato}</strong></td>
            <td>${c.comprador}</td>
            <td>${c.volumeAcordadoSacas.toLocaleString('pt-BR')} sc</td>
            <td>${volumeEntregueSacas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} sc (${percentual.toFixed(1)}%)</td>
            <td><span class="badge ${c.status === 'ATIVO' ? 'badge-success' : 'badge-warning'}">${c.status}</span></td>
          </tr>
        `;
      });
    }
  });
}

function refreshContractsList() {
  Promise.all([
    getAllFromStore('contracts'),
    getAllFromStore('stock_exits'),
    getAllFromStore('financial_transactions')
  ]).then(([contracts, exits, financial]) => {
    const listDiv = document.getElementById('contracts-list-cards');
    if (!listDiv) return;

    listDiv.innerHTML = '';
    if (contracts.length === 0) {
      listDiv.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 2rem;">Nenhum contrato encontrado. Comece cadastrando um acima!</div>';
      return;
    }

    contracts.forEach(c => {
      const saidasDoContrato = exits.filter(e => e.contratoVendaId === c.id);
      const volumeEntregueKG = saidasDoContrato.reduce((acc, curr) => acc + curr.pesoLiquidoKG, 0);
      const volumeEntregueSacas = volumeEntregueKG / 60;
      const percentual = Math.min(100, (volumeEntregueSacas / c.volumeAcordadoSacas) * 100);

      // Financeiro do contrato
      const financeContrato = financial.filter(f => f.contratoVendaId === c.id);
      const receitas = financeContrato.filter(f => f.tipo === 'RECEITA').reduce((acc, curr) => acc + curr.valor, 0);
      const despesas = financeContrato.filter(f => f.tipo === 'DESPESA').reduce((acc, curr) => acc + curr.valor, 0);
      const lucroContrato = receitas - despesas;

      listDiv.innerHTML += `
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <span class="badge ${c.status === 'ATIVO' ? 'badge-success' : 'badge-warning'}">${c.status}</span>
              <strong style="color: var(--primary-light);">${c.numeroContrato}</strong>
            </div>
            <h3 style="margin-bottom: 0.5rem; font-size: 1.1rem;">${c.comprador}</h3>
            
            <ul class="list-group" style="margin: 1rem 0; font-size: 0.85rem;">
              <li class="list-item"><span>Meta de Volume:</span> <strong>${c.volumeAcordadoSacas.toLocaleString('pt-BR')} sc</strong></li>
              <li class="list-item"><span>Preço Fixado:</span> <strong>R$ ${c.precoPorSaca.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / sc</strong></li>
              <li class="list-item"><span>Físico Entregue:</span> <strong>${volumeEntregueSacas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} sc</strong></li>
            </ul>

            <div class="progress-bar-container">
              <div class="progress-bar" style="width: ${percentual}%"></div>
            </div>
            <div style="font-size: 0.75rem; text-align: right; margin-bottom: 1rem; opacity: 0.8;">
              ${percentual.toFixed(1)}% do volume total embarcado
            </div>
          </div>

          <div style="border-top: 1px solid var(--border-color); padding-top: 0.8rem; margin-top: auto;">
            <div style="display: flex; justify-content: space-between; font-size: 0.9rem; margin-bottom: 0.5rem;">
              <span>Resultado Financeiro:</span>
              <strong style="color: ${lucroContrato >= 0 ? 'var(--success)' : 'var(--danger)'}">
                R$ ${lucroContrato.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </strong>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-secondary" style="flex: 1; padding: 0.4rem; font-size: 0.8rem;" onclick="viewContractDetails('${c.id}')">Detalhes</button>
              <button class="btn btn-danger" style="padding: 0.4rem;" onclick="deleteContract('${c.id}')">Excluir</button>
            </div>
          </div>
        </div>
      `;
    });
  });
}

function viewContractDetails(contractId) {
  Promise.all([
    getAllFromStore('contracts'),
    getAllFromStore('stock_exits'),
    getAllFromStore('financial_transactions')
  ]).then(([contracts, exits, financial]) => {
    const c = contracts.find(x => x.id === contractId);
    if (!c) return;

    const modal = document.getElementById('modal-contract-detail');
    const container = document.getElementById('contract-detail-content');
    
    const saidas = exits.filter(e => e.contratoVendaId === c.id);
    const finance = financial.filter(f => f.contratoVendaId === c.id);
    
    const totalCargasKG = saidas.reduce((acc, curr) => acc + curr.pesoLiquidoKG, 0);
    const totalCargasSacas = totalCargasKG / 60;
    
    const receitas = finance.filter(f => f.tipo === 'RECEITA').reduce((acc, curr) => acc + curr.valor, 0);
    const despesas = finance.filter(f => f.tipo === 'DESPESA').reduce((acc, curr) => acc + curr.valor, 0);
    const saldo = receitas - despesas;

    container.innerHTML = `
      <div class="contract-detail-container">
        <div>
          <h4>Informações do Contrato</h4>
          <ul class="list-group" style="margin-top: 1rem;">
            <li class="list-item"><span>Comprador:</span> <strong>${c.comprador}</strong></li>
            <li class="list-item"><span>Nº Contrato:</span> <strong>${c.numeroContrato}</strong></li>
            <li class="list-item"><span>Vigência:</span> <strong>${c.dataInicio} a ${c.dataFim}</strong></li>
            <li class="list-item"><span>Volume Alvo:</span> <strong>${c.volumeAcordadoSacas.toLocaleString('pt-BR')} sc</strong></li>
            <li class="list-item"><span>Preço Unitário:</span> <strong>R$ ${c.precoPorSaca.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></li>
            <li class="list-item"><span>Status:</span> <strong style="color: var(--success);">${c.status}</strong></li>
            <li class="list-item" style="flex-direction: column; align-items: flex-start; gap: 4px;">
              <span>Observações:</span>
              <p style="font-size: 0.85rem; opacity: 0.8; font-style: italic;">${c.observacoes || 'Sem observações.'}</p>
            </li>
          </ul>
        </div>
        <div>
          <h4>Extrato de Execução</h4>
          
          <div class="dashboard-grid" style="grid-template-columns: 1fr 1fr; gap: 1rem; margin: 1rem 0;">
            <div class="card" style="padding: 1rem;">
              <div class="card-title" style="font-size: 0.75rem;">Físico Entregue</div>
              <div class="card-value" style="font-size: 1.4rem;">${totalCargasSacas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} sc</div>
              <div style="font-size: 0.75rem;">Faltam: ${Math.max(0, c.volumeAcordadoSacas - totalCargasSacas).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} sc</div>
            </div>
            <div class="card" style="padding: 1rem;">
              <div class="card-title" style="font-size: 0.75rem;">Saldo Financeiro</div>
              <div class="card-value" style="font-size: 1.4rem; color: ${saldo >= 0 ? 'var(--success)' : 'var(--danger)'}">R$ ${saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
              <div style="font-size: 0.75rem;">Receita: R$ ${receitas.toLocaleString('pt-BR')} | Custos: R$ ${despesas.toLocaleString('pt-BR')}</div>
            </div>
          </div>

          <h5>Embarques Vinculados</h5>
          <div class="table-container" style="margin-top: 0.5rem; max-height: 150px; overflow-y: auto;">
            <table>
              <thead>
                <tr>
                  <th>Placa</th>
                  <th>NF</th>
                  <th>Peso Líquido</th>
                  <th>Sacas</th>
                </tr>
              </thead>
              <tbody>
                ${saidas.length === 0 ? '<tr><td colspan="4" style="text-align: center;">Nenhuma carga vinculada.</td></tr>' : 
                  saidas.map(s => `
                    <tr>
                      <td>${s.placaVeiculo}</td>
                      <td>${s.numeroNotaFiscal}</td>
                      <td>${s.pesoLiquidoKG.toLocaleString('pt-BR')} kg</td>
                      <td>${(s.pesoLiquidoKG / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} sc</td>
                    </tr>
                  `).join('')
                }
              </tbody>
            </table>
          </div>

          <h5 style="margin-top: 1rem;">Detalhamento Financeiro</h5>
          <div class="table-container" style="margin-top: 0.5rem; max-height: 150px; overflow-y: auto;">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Categoria</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                ${finance.length === 0 ? '<tr><td colspan="4" style="text-align: center;">Nenhuma transação cadastrada.</td></tr>' : 
                  finance.map(f => `
                    <tr>
                      <td>${f.dataVencimento}</td>
                      <td><span class="badge ${f.tipo === 'RECEITA' ? 'badge-success' : 'badge-danger'}">${f.tipo}</span></td>
                      <td>${f.categoria}</td>
                      <td>R$ ${f.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `).join('')
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    modal.classList.add('active');
    modal.querySelector('.btn-close-modal').onclick = () => modal.classList.remove('active');
  });
}

function deleteContract(id) {
  if (confirm("Deseja realmente excluir este contrato? Saídas e transações financeiras órfãs perderão a amarração.")) {
    deleteFromStore('contracts', id).then(() => refreshAllData());
  }
}

function refreshStockLists() {
  Promise.all([
    getAllFromStore('stock_entries'),
    getAllFromStore('stock_exits'),
    getAllFromStore('contracts')
  ]).then(([entries, exits, contracts]) => {
    // Renderiza Entradas
    const tbodyEntradas = document.getElementById('table-entries-body');
    if (tbodyEntradas) {
      tbodyEntradas.innerHTML = '';
      if (entries.length === 0) {
        tbodyEntradas.innerHTML = '<tr><td colspan="6" style="text-align: center;">Nenhuma carga recebida.</td></tr>';
      } else {
        entries.slice().reverse().forEach(e => {
          tbodyEntradas.innerHTML += `
            <tr>
              <td>${new Date(e.dataHora).toLocaleDateString('pt-BR')}</td>
              <td>${e.produtor}</td>
              <td><strong>${e.placaVeiculo}</strong></td>
              <td>${(e.pesoBrutoKG - e.taraKG).toLocaleString('pt-BR')} kg</td>
              <td>Umid: ${e.classificacao.umidadePercentual}% | Imp: ${e.classificacao.impurezaPercentual}%</td>
              <td><strong style="color: var(--primary-light);">${e.pesoLiquidoCalculadoKG.toLocaleString('pt-BR')} kg</strong></td>
            </tr>
          `;
        });
      }
    }

    // Renderiza Saídas
    const tbodySaidas = document.getElementById('table-exits-body');
    if (tbodySaidas) {
      tbodySaidas.innerHTML = '';
      if (exits.length === 0) {
        tbodySaidas.innerHTML = '<tr><td colspan="6" style="text-align: center;">Nenhuma carga despachada.</td></tr>';
      } else {
        exits.slice().reverse().forEach(ex => {
          const contrato = contracts.find(c => c.id === ex.contratoVendaId);
          const numContrato = contrato ? contrato.numeroContrato : 'Sem Contrato';
          
          tbodySaidas.innerHTML += `
            <tr>
              <td>${new Date(ex.dataHora).toLocaleDateString('pt-BR')}</td>
              <td><strong>${numContrato}</strong></td>
              <td><strong>${ex.placaVeiculo}</strong></td>
              <td>${ex.numeroNotaFiscal}</td>
              <td>${ex.pesoLiquidoKG.toLocaleString('pt-BR')} kg</td>
              <td>
                <button class="btn btn-danger" style="padding: 0.2rem 0.5rem; font-size: 0.8rem;" onclick="deleteExit('${ex.id}')">Cancelar</button>
              </td>
            </tr>
          `;
        });
      }
    }
  });
}

function deleteExit(id) {
  if (confirm("Cancelar este embarque devolverá o volume ao saldo físico e ao contrato. Confirma?")) {
    deleteFromStore('stock_exits', id).then(() => refreshAllData());
  }
}

function refreshFinancialList() {
  Promise.all([
    getAllFromStore('financial_transactions'),
    getAllFromStore('contracts')
  ]).then(([transactions, contracts]) => {
    const tbody = document.getElementById('table-financial-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    if (transactions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">Nenhuma transação lançada.</td></tr>';
      return;
    }

    transactions.slice().reverse().forEach(t => {
      const contrato = contracts.find(c => c.id === t.contratoVendaId);
      const numContrato = contrato ? contrato.numeroContrato : 'Outro';

      tbody.innerHTML += `
        <tr>
          <td>${t.dataVencimento}</td>
          <td><strong>${numContrato}</strong></td>
          <td><span class="badge ${t.tipo === 'RECEITA' ? 'badge-success' : 'badge-danger'}">${t.tipo}</span></td>
          <td>${t.categoria}</td>
          <td style="font-weight: 600; color: ${t.tipo === 'RECEITA' ? 'var(--success)' : 'var(--danger)'}">
            R$ ${t.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </td>
          <td>
            <button class="btn btn-danger" style="padding: 0.2rem 0.5rem; font-size: 0.8rem;" onclick="deleteFinance('${t.id}')">Excluir</button>
          </td>
        </tr>
      `;
    });
  });
}

function deleteFinance(id) {
  if (confirm("Confirma a exclusão deste registro financeiro?")) {
    deleteFromStore('financial_transactions', id).then(() => refreshAllData());
  }
}

// --- MÓDULO DE BACKUP (Offline JSON Export/Import) ---

function exportBackup() {
  Promise.all([
    getAllFromStore('contracts'),
    getAllFromStore('stock_entries'),
    getAllFromStore('stock_exits'),
    getAllFromStore('financial_transactions')
  ]).then(([contracts, entries, exits, financial]) => {
    const backupData = {
      version: 1,
      timestamp: new Date().toISOString(),
      contracts,
      stock_entries,
      stock_exits,
      financial_transactions: financial
    };

    const jsonString = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_soyama_estoque_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }).catch(err => {
    alert("Falha ao exportar backup: " + err);
  });
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(event) {
    try {
      const data = JSON.parse(event.target.result);
      if (!data.contracts || !data.stock_entries || !data.stock_exits || !data.financial_transactions) {
        throw new Error("Formato de arquivo de backup inválido.");
      }

      if (!confirm("Esta importação irá mesclar os dados importados com os existentes no navegador. Deseja continuar?")) {
        return;
      }

      // Salva cada elemento no banco correspondente
      const saveAll = [];
      data.contracts.forEach(c => saveAll.push(saveToStore('contracts', c)));
      data.stock_entries.forEach(e => saveAll.push(saveToStore('stock_entries', e)));
      data.stock_exits.forEach(ex => saveAll.push(saveToStore('stock_exits', ex)));
      data.financial_transactions.forEach(f => saveAll.push(saveToStore('financial_transactions', f)));

      Promise.all(saveAll).then(() => {
        alert("Backup restaurado com sucesso no navegador!");
        refreshAllData();
      }).catch(err => {
        alert("Erro ao salvar alguns registros do backup: " + err);
      });

    } catch (error) {
      alert("Erro ao importar o arquivo de backup: " + error.message);
    }
  };
  reader.readAsText(file);
}
