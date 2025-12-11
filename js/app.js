// RMS Frontend JS
// Storage keys
const MENU_KEY = 'rms_menu_v1';
const ORDERS_KEY = 'rms_orders_v1';

// Helper: safe parse float using cents (integer arithmetic)
function toCents(value){
  // value is number or string
  const num = Number(value);
  return Math.round(num * 100);
}
function fromCents(cents){
  return (cents / 100).toFixed(2);
}

// Initial sample menu
const sampleMenu = [
  {id: 'm1', name: 'Fried Rice', price_cents: toCents(35.00), category: 'Food', image: null},
  {id: 'm2', name: 'Grilled Chicken', price_cents: toCents(25.00), category: 'Food', image: null},
  {id: 'm3', name: 'Soft Drink', price_cents: toCents(5.50), category: 'Drink', image: null},
];

// Load / Save helpers
function loadMenu(){
  const raw = localStorage.getItem(MENU_KEY);
  if(!raw){
    localStorage.setItem(MENU_KEY, JSON.stringify(sampleMenu));
    return sampleMenu.slice();
  }
  try{ return JSON.parse(raw); }catch(e){ return sampleMenu.slice(); }
}
function saveMenu(menu){ localStorage.setItem(MENU_KEY, JSON.stringify(menu)); }

function loadOrders(){
  const raw = localStorage.getItem(ORDERS_KEY);
  if(!raw){ localStorage.setItem(ORDERS_KEY, JSON.stringify([])); return []; }
  try{ return JSON.parse(raw); }catch(e){ return []; }
}
function saveOrders(orders){ localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); }

// UI elements
const menuListEl = document.getElementById('menuList');
const menuForm = document.getElementById('menuForm');
const menuModalEl = document.getElementById('menuModal');
const menuSearch = document.getElementById('menuSearch');

let menu = loadMenu();
let orders = loadOrders();

// Render menu cards
function renderMenu(filter=''){
  menuListEl.innerHTML = '';
  const filtered = menu.filter(it=>{
    const q = filter.trim().toLowerCase();
    if(!q) return true;
    return it.name.toLowerCase().includes(q) || (it.category||'').toLowerCase().includes(q);
  });
  if(filtered.length===0){
    menuListEl.innerHTML = '<div class="col-12"><div class="alert alert-info">No menu items found.</div></div>';
    return;
  }
  filtered.forEach(it=>{
    const col = document.createElement('div');
    col.className = 'col-md-4';
    col.innerHTML = `
      <div class="card p-3 d-flex flex-row gap-3 align-items-center">
        <img src="${it.image||'images/placeholder.png'}" class="menu-image" alt="">
        <div class="flex-grow-1">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <h6 class="mb-1">${it.name}</h6>
              <div class="text-muted small">${it.category||'Uncategorized'}</div>
            </div>
            <div class="text-end">
              <div class="fw-bold">GHS ${fromCents(it.price_cents)}</div>
              <div class="mt-2">
                <button class="btn btn-sm btn-outline-primary btn-edit" data-id="${it.id}">Edit</button>
                <button class="btn btn-sm btn-outline-danger btn-del" data-id="${it.id}">Delete</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    menuListEl.appendChild(col);
  });

  // attach events
  document.querySelectorAll('.btn-edit').forEach(btn=>{
    btn.addEventListener('click', e=>{
      const id = e.target.dataset.id;
      openEditMenu(id);
    });
  });
  document.querySelectorAll('.btn-del').forEach(btn=>{
    btn.addEventListener('click', e=>{
      const id = e.target.dataset.id;
      if(confirm('Delete this menu item?')){
        menu = menu.filter(m=>m.id!==id);
        saveMenu(menu);
        renderMenu(menuSearch.value);
        populateMenuSelect();
      }
    });
  });
}

// Modal management (bootstrap)
const menuModal = new bootstrap.Modal(menuModalEl);

// Open edit
function openEditMenu(id){
  const item = menu.find(m=>m.id===id);
  if(!item) return;
  document.getElementById('menuId').value = item.id;
  document.getElementById('menuName').value = item.name;
  document.getElementById('menuPrice').value = (item.price_cents/100).toFixed(2);
  document.getElementById('menuCategory').value = item.category||'';
  document.getElementById('menuImage').value = '';
  menuModal.show();
}

// New
document.getElementById('btnAddMenu').addEventListener('click', e=>{
  document.getElementById('menuId').value = '';
  menuForm.reset();
  menuModal.show();
});

// Menu form submit
menuForm.addEventListener('submit', async (ev)=>{
  ev.preventDefault();
  const id = document.getElementById('menuId').value || ('m'+Date.now());
  const name = document.getElementById('menuName').value.trim();
  const price_cents = toCents(document.getElementById('menuPrice').value || 0);
  const category = document.getElementById('menuCategory').value.trim();
  let imageData = null;

  const file = document.getElementById('menuImage').files[0];
  if(file){
    imageData = await readFileAsDataURL(file);
  }

  const existing = menu.find(m=>m.id===id);
  if(existing){
    existing.name = name; existing.price_cents = price_cents; existing.category = category;
    if(imageData) existing.image = imageData;
  } else {
    menu.push({id, name, price_cents, category, image: imageData});
  }
  saveMenu(menu);
  menuModal.hide();
  renderMenu(menuSearch.value);
  populateMenuSelect();
});

// readFile helper
function readFileAsDataURL(file){
  return new Promise((res, rej)=>{
    const fr = new FileReader();
    fr.onload = ()=>res(fr.result);
    fr.onerror = ()=>rej();
    fr.readAsDataURL(file);
  });
}

// Menu search
menuSearch.addEventListener('input', ()=>renderMenu(menuSearch.value));

// Populate menu select for orders
const selectMenuItem = document.getElementById('selectMenuItem');
function populateMenuSelect(){
  selectMenuItem.innerHTML = '<option value="">Select Menu Item</option>';
  menu.forEach(it=>{
    const opt = document.createElement('option');
    opt.value = it.id;
    opt.textContent = `${it.name} — GHS ${fromCents(it.price_cents)}`;
    selectMenuItem.appendChild(opt);
  });
}

// Order logic
let currentOrder = { id: null, customer: '', items: [] }; // items: [{menuId, qty, price_cents}]
const currentOrderTable = document.querySelector('#currentOrderTable tbody');
const orderTotalEl = document.getElementById('orderTotal');

function renderCurrentOrder(){
  currentOrderTable.innerHTML = '';
  let totalCents = 0;
  currentOrder.items.forEach((it, idx)=>{
    const menuItem = menu.find(m=>m.id===it.menuId);
    const tr = document.createElement('tr');
    const lineCents = it.qty * it.price_cents;
    totalCents += lineCents;
    tr.innerHTML = `<td>${menuItem ? menuItem.name : 'Unknown'}</td>
      <td>${it.qty}</td>
      <td>GHS ${fromCents(it.price_cents)}</td>
      <td>GHS ${fromCents(lineCents)}</td>
      <td><button class="btn btn-sm btn-outline-danger btn-remove" data-idx="${idx}">Remove</button></td>`;
    currentOrderTable.appendChild(tr);
  });
  orderTotalEl.textContent = fromCents(totalCents);

  document.querySelectorAll('.btn-remove').forEach(btn=>{
    btn.addEventListener('click', e=>{
      const idx = Number(e.target.dataset.idx);
      currentOrder.items.splice(idx,1);
      renderCurrentOrder();
    });
  });
}

document.getElementById('addToOrder').addEventListener('click', ()=>{
  const menuId = selectMenuItem.value;
  const qty = Math.max(1, Math.floor(Number(document.getElementById('selectQty').value) || 1));
  if(!menuId) return alert('Select a menu item');
  const m = menu.find(x=>x.id===menuId);
  if(!m) return alert('Menu item not found');
  currentOrder.items.push({menuId, qty, price_cents: m.price_cents});
  renderCurrentOrder();
});

document.getElementById('clearOrder').addEventListener('click', ()=>{
  if(confirm('Clear current order?')){ currentOrder = {id:null, customer:'', items:[]}; renderCurrentOrder(); document.getElementById('customerName').value=''; }
});

// Save order
document.getElementById('saveOrder').addEventListener('click', ()=>{
  if(currentOrder.items.length===0) return alert('Add items to the order first');
  const ordersLocal = loadOrders();
  const id = 'o'+Date.now();
  const customer = document.getElementById('customerName').value.trim();
  // compute total carefully using cents
  let total_cents = 0;
  currentOrder.items.forEach(it=>{ total_cents += it.qty * it.price_cents; });

  const newOrder = { id, customer, items: currentOrder.items.slice(), total_cents, status: 'pending', created_at: new Date().toISOString() };
  ordersLocal.unshift(newOrder); // add to front
  saveOrders(ordersLocal);
  orders = ordersLocal;
  currentOrder = {id:null, customer:'', items:[]};
  document.getElementById('customerName').value = '';
  renderCurrentOrder();
  renderOrdersList();
  updateReport();
});

// Orders list rendering
const ordersListEl = document.getElementById('ordersList');
function renderOrdersList(filter='all'){
  ordersListEl.innerHTML = '';
  const list = orders.filter(o=>{
    if(filter==='all') return true;
    return o.status===filter;
  });
  if(list.length===0){ ordersListEl.innerHTML = '<div class="alert alert-info">No orders</div>'; return; }
  list.forEach(o=>{
    const card = document.createElement('div');
    card.className = 'card mb-2';
    card.innerHTML = `
      <div class="card-body">
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <div class="small text-muted">${new Date(o.created_at).toLocaleString()}</div>
            <h6 class="mb-1">${o.customer || 'Walk-in'}</h6>
            <div class="small text-muted">Items: ${o.items.map(i=> (menu.find(m=>m.id===i.menuId)||{name:'?' }).name + ' x'+i.qty).join(', ')}</div>
          </div>
          <div class="text-end">
            <div class="fw-bold">GHS ${fromCents(o.total_cents)}</div>
            <div class="mt-2">
              <span class="badge bg-${statusBadgeClass(o.status)} badge-status">${o.status}</span>
            </div>
          </div>
        </div>
        <div class="mt-3 d-flex gap-2">
          ${o.status !== 'completed' ? `<button class="btn btn-sm btn-outline-primary btn-change" data-id="${o.id}">Next</button>` : ''}
          ${o.status !== 'completed' ? `<button class="btn btn-sm btn-success btn-complete" data-id="${o.id}">Complete & Pay</button>` : ''}
          <button class="btn btn-sm btn-outline-danger btn-delete-order" data-id="${o.id}">Delete</button>
        </div>
      </div>
    `;
    ordersListEl.appendChild(card);
  });

  // attach buttons
  document.querySelectorAll('.btn-change').forEach(b=>{
    b.addEventListener('click', e=>{
      const id = e.target.dataset.id;
      changeOrderNext(id);
    });
  });
  document.querySelectorAll('.btn-complete').forEach(b=>{
    b.addEventListener('click', e=>{
      const id = e.target.dataset.id;
      completeOrder(id);
    });
  });
  document.querySelectorAll('.btn-delete-order').forEach(b=>{
    b.addEventListener('click', e=>{
      const id = e.target.dataset.id;
      if(confirm('Delete order?')){
        orders = orders.filter(x=>x.id!==id);
        saveOrders(orders);
        renderOrdersList();
        updateReport();
      }
    });
  });
}

function statusBadgeClass(status){
  switch(status){
    case 'pending': return 'warning';
    case 'preparing': return 'info';
    case 'ready': return 'primary';
    case 'completed': return 'success';
    default: return 'secondary';
  }
}

function changeOrderNext(id){
  const idx = orders.findIndex(o=>o.id===id); if(idx===-1) return;
  const s = orders[idx].status;
  const orderNext = { 'pending':'preparing', 'preparing':'ready', 'ready':'ready' }[s] || 'pending';
  orders[idx].status = orderNext;
  saveOrders(orders);
  renderOrdersList(currentFilter);
  updateReport();
}

function completeOrder(id){
  const idx = orders.findIndex(o=>o.id===id); if(idx===-1) return;
  orders[idx].status = 'completed';
  orders[idx].completed_at = new Date().toISOString();
  saveOrders(orders);
  renderOrdersList(currentFilter);
  updateReport();
}

// Filters
let currentFilter = 'all';
document.getElementById('filterAll').addEventListener('click', ()=>{ currentFilter='all'; renderOrdersList('all'); });
document.getElementById('filterPending').addEventListener('click', ()=>{ currentFilter='pending'; renderOrdersList('pending'); });
document.getElementById('filterPreparing').addEventListener('click', ()=>{ currentFilter='preparing'; renderOrdersList('preparing'); });
document.getElementById('filterReady').addEventListener('click', ()=>{ currentFilter='ready'; renderOrdersList('ready'); });
document.getElementById('filterCompleted').addEventListener('click', ()=>{ currentFilter='completed'; renderOrdersList('completed'); });

// New order button
document.getElementById('btnNewOrder').addEventListener('click', ()=>{
  currentOrder = {id:null, customer:'', items:[]};
  renderCurrentOrder();
  document.getElementById('customerName').value = '';
  window.scrollTo({top: document.getElementById('ordersSection').offsetTop, behavior:'smooth'});
});

// Export sales
document.getElementById('exportSales').addEventListener('click', ()=>{
  const completed = orders.filter(o=>o.status==='completed');
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(completed,null,2));
  const a = document.createElement('a');
  a.href = dataStr; a.download = 'completed_orders.json'; document.body.appendChild(a); a.click(); a.remove();
});

// Update report area
function updateReport(){
  const totalOrders = orders.length;
  const completed = orders.filter(o=>o.status==='completed');
  const completedCount = completed.length;
  let revenueCents = 0;
  completed.forEach(o=> revenueCents += o.total_cents );
  document.getElementById('report_total_orders').textContent = totalOrders;
  document.getElementById('report_completed_orders').textContent = completedCount;
  document.getElementById('report_total_revenue').textContent = fromCents(revenueCents);

  // completed orders list
  const completedListEl = document.getElementById('completedOrdersList');
  completedListEl.innerHTML = '';
  completed.slice().sort((a,b)=> new Date(b.completed_at) - new Date(a.completed_at)).forEach(o=>{
    const div = document.createElement('div');
    div.className = 'd-flex justify-content-between align-items-center py-2 border-bottom';
    div.innerHTML = `<div><div class="small text-muted">${new Date(o.completed_at).toLocaleString()}</div><div><strong>${o.customer||'Walk-in'}</strong> — GHS ${fromCents(o.total_cents)}</div></div><div class="small text-muted">${o.items.length} items</div>`;
    completedListEl.appendChild(div);
  });
}

// init
function init(){
  menu = loadMenu();
  orders = loadOrders();
  renderMenu();
  populateMenuSelect();
  renderCurrentOrder();
  renderOrdersList();
  updateReport();
}
init();
