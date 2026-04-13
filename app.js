(function () {
  const STANDS = {
    'fruit-stack': {
      slug: 'fruit-stack',
      name: 'Fruit Stack',
      accent: '#a8c545',
      accentDark: '#8aaa34',
      secondaryAccent: '#f40096',
      bg: '#ffffff',
      card: '#ffffff',
      text: '#243116',
      muted: '#6b7280',
      badgeBg: '#eff6d6',
      badgeText: '#51621f',
      logo: 'assets/LOGO FRUIT STACK.jpg'
    },
    'korea-hanina': {
      slug: 'korea-hanina',
      name: 'Korea Hanina',
      accent: '#c40a16',
      accentDark: '#970a13',
      secondaryAccent: '#f0dcc1',
      bg: '#fff7f7',
      card: '#ffffff',
      text: '#3a1113',
      muted: '#7d4d4f',
      badgeBg: '#f8e7d0',
      badgeText: '#7a372d',
      logo: 'assets/LOGO KORE HANINA.png'
    }
  };

  const selectedStand = STANDS[localStorage.getItem('selected_stand_slug') || ''] || null;
  const page = document.body.dataset.page;
  if (page && !selectedStand) {
    window.location.replace('home.html');
    return;
  }

  function applyTheme(stand) {
    if (!stand) return;
    const root = document.documentElement;
    root.style.setProperty('--bg', stand.bg);
    root.style.setProperty('--card', stand.card);
    root.style.setProperty('--text', stand.text);
    root.style.setProperty('--muted', stand.muted);
    root.style.setProperty('--accent', stand.accent);
    root.style.setProperty('--accent-dark', stand.accentDark);
    root.style.setProperty('--secondary-accent', stand.secondaryAccent);
    root.style.setProperty('--badge-bg', stand.badgeBg);
    root.style.setProperty('--badge-text', stand.badgeText);

    const title = document.getElementById('standTitle');
    if (title) title.textContent = stand.name;
    const logo = document.getElementById('standLogo');
    if (logo) {
      logo.src = stand.logo;
      logo.alt = stand.name;
    }
    document.title = `${stand.name} - ${document.title}`;
  }

  applyTheme(selectedStand);

  const config = window.APP_CONFIG || {};
  const isConfigured = config.SUPABASE_URL && !config.SUPABASE_URL.includes('REMPLACE') && config.SUPABASE_ANON_KEY && !config.SUPABASE_ANON_KEY.includes('REMPLACE');

  const statusEls = [
    document.getElementById('connectionStatus'),
    document.getElementById('prepConnectionStatus'),
    document.getElementById('productConnectionStatus')
  ].filter(Boolean);

  function setStatus(text) {
    statusEls.forEach(el => el.textContent = text);
  }

  if (!isConfigured) {
    setStatus('Config à compléter');
    console.warn('Complète config.js avant de tester.');
    return;
  }

  const supabase = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
  setStatus('Connecté');

  const fmtAr = (value) => `${Number(value || 0).toLocaleString('fr-FR')} Ar`;
  const escapeHtml = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  async function getStandId() {
    const { data, error } = await supabase.from('stands').select('id, slug, name').eq('slug', selectedStand.slug).single();
    if (error) throw error;
    return data.id;
  }

  let standIdPromise = null;
  function requireStandId() {
    if (!standIdPromise) standIdPromise = getStandId();
    return standIdPromise;
  }

  async function fetchProducts() {
    const standId = await requireStandId();
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('stand_id', standId)
      .order('name', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function fetchRecentOrders() {
    const { data, error } = await supabase
      .from('orders_with_items')
      .select('*')
      .eq('stand_slug', selectedStand.slug)
      .order('created_at', { ascending: false })
      .limit(10);
    if (error) throw error;
    return data || [];
  }

  async function fetchQueueOrders() {
    const { data, error } = await supabase
      .from('orders_with_items')
      .select('*')
      .eq('stand_slug', selectedStand.slug)
      .in('status', ['pending', 'preparing'])
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function saveProduct(payload, id) {
    const standId = await requireStandId();
    const fullPayload = { ...payload, stand_id: standId };
    if (id) {
      const { error } = await supabase.from('products').update(fullPayload).eq('id', id).eq('stand_id', standId);
      if (error) throw error;
      return;
    }
    const { error } = await supabase.from('products').insert(fullPayload);
    if (error) throw error;
  }

  async function createOrder(orderPayload, itemsPayload) {
    const standId = await requireStandId();
    const { data: orderRows, error: orderError } = await supabase
      .from('orders')
      .insert({ ...orderPayload, stand_id: standId })
      .select('id')
      .limit(1);
    if (orderError) throw orderError;
    const orderId = orderRows[0].id;

    const rows = itemsPayload.map(item => ({ ...item, order_id: orderId }));
    const { error: itemsError } = await supabase.from('order_items').insert(rows);
    if (itemsError) throw itemsError;
  }

  async function updateOrderStatus(orderId, status) {
    const standId = await requireStandId();
    const updates = { status };
    if (status === 'done') updates.done_at = new Date().toISOString();
    const { error } = await supabase.from('orders').update(updates).eq('id', orderId).eq('stand_id', standId);
    if (error) throw error;
  }

  function statusLabel(status) {
    if (status === 'pending') return 'En attente';
    if (status === 'preparing') return 'En préparation';
    if (status === 'done') return 'Terminée';
    return status;
  }

  function statusClass(status) {
    if (status === 'pending') return 'pending';
    if (status === 'preparing') return 'preparing';
    if (status === 'done') return 'done';
    return '';
  }

  function renderOrderCard(order) {
    const items = Array.isArray(order.items) ? order.items : [];
    return `
      <div class="order-item">
        <div class="section-head">
          <div>
            <strong>#${order.order_number || order.id.slice(0, 8)}</strong>
            <div class="muted">${escapeHtml(order.customer_name || 'Client non renseigné')}</div>
          </div>
          <span class="pill ${statusClass(order.status)}">${statusLabel(order.status)}</span>
        </div>
        <ul class="order-lines">
          ${items.map(item => `<li>${escapeHtml(item.product_name)} × ${item.quantity} — ${fmtAr(item.line_total)}</li>`).join('')}
        </ul>
        ${order.note ? `<div class="muted">Note: ${escapeHtml(order.note)}</div>` : ''}
        <div class="section-head">
          <span class="muted">${new Date(order.created_at).toLocaleString('fr-FR')}</span>
          <strong>${fmtAr(order.total_amount)}</strong>
        </div>
      </div>
    `;
  }

  async function initCashierPage() {
    const productsContainer = document.getElementById('productsContainer');
    const orderForm = document.getElementById('orderForm');
    const orderTotalEl = document.getElementById('orderTotal');
    const recentOrdersEl = document.getElementById('recentOrders');
    if (!productsContainer || !orderForm) return;

    async function renderProducts() {
      try {
        const products = (await fetchProducts()).filter(p => p.is_active);
        if (!products.length) {
          productsContainer.innerHTML = '<div class="empty">Aucun produit actif pour ce stand.</div>';
          return;
        }
        productsContainer.innerHTML = products.map(product => `
          <div class="product-item">
            <div class="product-picker">
              <div>
                <strong>${escapeHtml(product.name)}</strong>
                <div class="price">${fmtAr(product.price)}${product.category ? ` · ${escapeHtml(product.category)}` : ''}</div>
              </div>
              <label>
                Quantité
                <input type="number" min="0" step="1" value="0" data-product-id="${product.id}" data-product-name="${escapeHtml(product.name)}" data-product-price="${product.price}" class="qty-input" />
              </label>
              <div class="muted">${product.description ? escapeHtml(product.description) : ''}</div>
            </div>
          </div>
        `).join('');
        productsContainer.querySelectorAll('.qty-input').forEach(input => input.addEventListener('input', updateTotal));
        updateTotal();
      } catch (e) {
        productsContainer.innerHTML = `<div class="empty">Erreur produits: ${escapeHtml(e.message)}</div>`;
      }
    }

    function getSelectedItems() {
      return [...productsContainer.querySelectorAll('.qty-input')]
        .map(input => ({
          product_id: input.dataset.productId,
          product_name: input.dataset.productName,
          unit_price: Number(input.dataset.productPrice),
          quantity: Number(input.value || 0)
        }))
        .filter(item => item.quantity > 0)
        .map(item => ({ ...item, line_total: item.unit_price * item.quantity }));
    }

    function updateTotal() {
      const total = getSelectedItems().reduce((sum, item) => sum + item.line_total, 0);
      orderTotalEl.textContent = fmtAr(total);
    }

    async function renderRecentOrders() {
      try {
        const orders = await fetchRecentOrders();
        recentOrdersEl.innerHTML = orders.length
          ? orders.map(renderOrderCard).join('')
          : '<div class="empty">Aucune commande pour ce stand.</div>';
      } catch (e) {
        recentOrdersEl.innerHTML = `<div class="empty">Erreur commandes: ${escapeHtml(e.message)}</div>`;
      }
    }

    orderForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const selectedItems = getSelectedItems();
      if (!selectedItems.length) {
        alert('Choisis au moins un produit.');
        return;
      }
      const total = selectedItems.reduce((sum, item) => sum + item.line_total, 0);
      const orderPayload = {
        customer_name: document.getElementById('customerName').value.trim() || null,
        note: document.getElementById('orderNote').value.trim() || null,
        total_amount: total,
        status: 'pending'
      };
      try {
        await createOrder(orderPayload, selectedItems);
        orderForm.reset();
        renderProducts();
        renderRecentOrders();
        alert(`Commande enregistrée pour ${selectedStand.name}.`);
      } catch (err) {
        alert(`Erreur: ${err.message}`);
      }
    });

    document.getElementById('refreshProductsBtn')?.addEventListener('click', renderProducts);
    document.getElementById('refreshOrdersBtn')?.addEventListener('click', renderRecentOrders);

    renderProducts();
    renderRecentOrders();

    const standId = await requireStandId();
    supabase.channel(`realtime-cashier-${selectedStand.slug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `stand_id=eq.${standId}` }, renderRecentOrders)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products', filter: `stand_id=eq.${standId}` }, renderProducts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, renderRecentOrders)
      .subscribe();
  }

  async function initPrepPage() {
    const queueList = document.getElementById('queueList');
    if (!queueList) return;

    async function renderQueue() {
      try {
        const orders = await fetchQueueOrders();
        if (!orders.length) {
          queueList.innerHTML = '<div class="empty">Aucune commande à préparer pour ce stand.</div>';
          return;
        }
        queueList.innerHTML = orders.map(order => {
          const items = Array.isArray(order.items) ? order.items : [];
          return `
            <div class="queue-item">
              <div class="section-head">
                <div>
                  <strong>#${order.order_number || order.id.slice(0, 8)}</strong>
                  <div class="muted">${escapeHtml(order.customer_name || 'Client non renseigné')}</div>
                </div>
                <span class="pill ${statusClass(order.status)}">${statusLabel(order.status)}</span>
              </div>
              <ul class="order-lines">
                ${items.map(item => `<li>${escapeHtml(item.product_name)} × ${item.quantity}</li>`).join('')}
              </ul>
              ${order.note ? `<div class="muted">Note: ${escapeHtml(order.note)}</div>` : ''}
              <div class="order-actions">
                ${order.status === 'pending' ? `<button data-action="preparing" data-id="${order.id}">Passer en préparation</button>` : ''}
                ${order.status !== 'done' ? `<button data-action="done" data-id="${order.id}">Marquer terminée</button>` : ''}
              </div>
            </div>
          `;
        }).join('');

        queueList.querySelectorAll('button[data-action]').forEach(btn => {
          btn.addEventListener('click', async () => {
            try {
              await updateOrderStatus(btn.dataset.id, btn.dataset.action);
              renderQueue();
            } catch (err) {
              alert(`Erreur: ${err.message}`);
            }
          });
        });
      } catch (e) {
        queueList.innerHTML = `<div class="empty">Erreur file: ${escapeHtml(e.message)}</div>`;
      }
    }

    document.getElementById('refreshPrepBtn')?.addEventListener('click', renderQueue);
    renderQueue();

    const standId = await requireStandId();
    supabase.channel(`realtime-prep-${selectedStand.slug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `stand_id=eq.${standId}` }, renderQueue)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, renderQueue)
      .subscribe();
  }

  async function initProductsPage() {
    const productList = document.getElementById('productList');
    const productForm = document.getElementById('productForm');
    if (!productList || !productForm) return;

    function fillForm(product) {
      document.getElementById('productId').value = product.id;
      document.getElementById('productName').value = product.name || '';
      document.getElementById('productPrice').value = product.price || 0;
      document.getElementById('productCategory').value = product.category || '';
      document.getElementById('productDescription').value = product.description || '';
      document.getElementById('productActive').value = String(product.is_active);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async function renderProductList() {
      try {
        const products = await fetchProducts();
        if (!products.length) {
          productList.innerHTML = '<div class="empty">Aucun produit pour ce stand.</div>';
          return;
        }
        productList.innerHTML = products.map(product => `
          <div class="admin-item">
            <div class="section-head">
              <div>
                <strong>${escapeHtml(product.name)}</strong>
                <div class="muted">${fmtAr(product.price)}${product.category ? ` · ${escapeHtml(product.category)}` : ''}</div>
              </div>
              <span class="pill ${product.is_active ? 'done' : 'pending'}">${product.is_active ? 'Actif' : 'Inactif'}</span>
            </div>
            ${product.description ? `<div class="muted">${escapeHtml(product.description)}</div>` : ''}
            <div class="admin-actions">
              <button data-edit-id="${product.id}">Modifier</button>
              <button class="secondary" data-toggle-id="${product.id}" data-next="${product.is_active ? 'false' : 'true'}">${product.is_active ? 'Désactiver' : 'Activer'}</button>
            </div>
          </div>
        `).join('');

        productList.querySelectorAll('[data-edit-id]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const products = await fetchProducts();
            const product = products.find(p => p.id === btn.dataset.editId);
            if (product) fillForm(product);
          });
        });

        productList.querySelectorAll('[data-toggle-id]').forEach(btn => {
          btn.addEventListener('click', async () => {
            try {
              await saveProduct({ is_active: btn.dataset.next === 'true' }, btn.dataset.toggleId);
              renderProductList();
            } catch (err) {
              alert(`Erreur: ${err.message}`);
            }
          });
        });
      } catch (e) {
        productList.innerHTML = `<div class="empty">Erreur produits: ${escapeHtml(e.message)}</div>`;
      }
    }

    productForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('productId').value || null;
      const payload = {
        name: document.getElementById('productName').value.trim(),
        price: Number(document.getElementById('productPrice').value || 0),
        category: document.getElementById('productCategory').value.trim() || null,
        description: document.getElementById('productDescription').value.trim() || null,
        is_active: document.getElementById('productActive').value === 'true'
      };
      try {
        await saveProduct(payload, id);
        productForm.reset();
        document.getElementById('productId').value = '';
        renderProductList();
        alert(id ? 'Produit mis à jour.' : `Produit ajouté à ${selectedStand.name}.`);
      } catch (err) {
        alert(`Erreur: ${err.message}`);
      }
    });

    document.getElementById('resetProductBtn')?.addEventListener('click', () => {
      productForm.reset();
      document.getElementById('productId').value = '';
    });
    document.getElementById('refreshProductListBtn')?.addEventListener('click', renderProductList);

    renderProductList();

    const standId = await requireStandId();
    supabase.channel(`realtime-products-${selectedStand.slug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products', filter: `stand_id=eq.${standId}` }, renderProductList)
      .subscribe();
  }

  initCashierPage();
  initPrepPage();
  initProductsPage();
})();
