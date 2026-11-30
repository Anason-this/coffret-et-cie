import { card, number, pageSize, productLabel } from '/assets/cards.f6ca61e189bb.js';

const grid = document.querySelector('#grid');
const search = document.querySelector('.search');
const query = new URLSearchParams(location.search).get('q') || '';
search.elements.q.value = query;

if (grid) {
  const family = document.querySelector('[data-catalog]').dataset.catalog;
  const form = document.querySelector('#filters');
  const sort = document.querySelector('#sort');
  const count = document.querySelector('#results-count');
  const empty = document.querySelector('#empty');
  const error = document.querySelector('#load-error');
  const pagination = document.querySelector('#pagination');
  const pageJump = document.querySelector('.page-jump');
  const shortcuts = document.querySelector('[data-type-shortcuts]');
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/(?<=\d)[ \u00a0\u202f](?=\d{3}\b)/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ');
  let filtered = [];
  let currentPage = 1;
  let dataRequest;
  let refreshSequence = 0;

  function render() {
    const start = (currentPage - 1) * pageSize;
    grid.innerHTML = filtered.slice(start, start + pageSize).map(card).join('');
    count.textContent = number(filtered.length) + (filtered.length === 1 ? ' produit' : ' produits');
    empty.hidden = filtered.length !== 0;
    const total = Math.ceil(filtered.length / pageSize);
    pagination.hidden = total < 2;
    pagination.innerHTML = `<button type="button" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>← Précédente</button>
      <span>Page ${currentPage} sur ${total}</span><button type="button" data-page="${currentPage + 1}" ${currentPage >= total ? 'disabled' : ''}>Suivante →</button>`;
  }

  async function refresh() {
    const sequence = ++refreshSequence;
    error.hidden = true;
    try {
      dataRequest ??= fetch("/assets/catalogue.aca2cbb6aa31.json").then(response => {
        if (!response.ok) throw new Error(`Catalogue data returned HTTP ${response.status}`);
        return response.json();
      }).catch(cause => {
        dataRequest = undefined;
        throw cause;
      });
      const catalogData = await dataRequest;
      if (sequence !== refreshSequence) return;
      const selected = new FormData(form);
      const color = selected.get('color');
      const type = selected.get('type');
      const terms = normalize(search.elements.q.value.trim()).split(/\s+/).filter(Boolean);
      filtered = catalogData.filter(p => {
        const searchable = normalize([productLabel(p), p.type, p.specification, p.searchTerms, 'à personnaliser'].join(' '));
        return (!family || p.family === family) && terms.every(term => searchable.includes(term))
          && (!color || p.colors.includes(color)) && (!type || p.type === type)
          && (!selected.has('available') || p.stock > 0);
      });
      if (sort.value === 'stock') filtered.sort((a, b) => (b.stock ?? -1) - (a.stock ?? -1));
      if (sort.value === 'name') filtered.sort((a, b) => productLabel(a).localeCompare(productLabel(b), 'fr'));
      if (pageJump) pageJump.hidden = Boolean(terms.length || color || type || selected.has('available') || sort.value !== 'default');
      shortcuts?.querySelectorAll('[data-type]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.type === type));
      });
      currentPage = 1;
      render();
    } catch (cause) {
      if (sequence !== refreshSequence) return;
      console.error('Catalogue search failed', cause);
      error.hidden = false;
    }
  }

  pagination.addEventListener('click', event => {
    const button = event.target.closest('button[data-page]');
    if (!button) return;
    currentPage = Number(button.dataset.page);
    render();
    document.querySelector('#result-title').focus();
  });
  if (!family) {
    let debounce;
    search.addEventListener('submit', event => {
      event.preventDefault();
      clearTimeout(debounce);
      const url = new URL('/', location.origin);
      const value = search.elements.q.value.trim();
      if (value) url.searchParams.set('q', value);
      history.replaceState(null, '', url);
      refresh();
    });
    search.elements.q.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(refresh, 160);
    });
  }
  form.addEventListener('change', refresh);
  form.addEventListener('reset', () => requestAnimationFrame(refresh));
  sort.addEventListener('change', refresh);
  if (shortcuts) {
    const typeSelect = form.elements.type;
    shortcuts.addEventListener('click', event => {
      const button = event.target.closest('button[data-type]');
      if (!button) return;
      typeSelect.value = typeSelect.value === button.dataset.type ? '' : button.dataset.type;
      refresh();
    });
    shortcuts.hidden = false;
  }
  if (query) refresh();
}
