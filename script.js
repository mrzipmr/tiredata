// =========================================================
// FIREBASE CONFIGURATION (ОБЯЗАТЕЛЬНО ЗАМЕНИТЕ ПЛЕЙСХОЛДЕРЫ)
// =========================================================
const firebaseConfig = {
  apiKey: "AIzaSyA6Ftt9tYcuuq0YfYzVMGyXKLhtUWyF5Fk",
  authDomain: "tdata-tdata.firebaseapp.com",
  projectId: "tdata-tdata",
  storageBucket: "tdata-tdata.firebasestorage.app",
  messagingSenderId: "804127804855",
  appId: "1:804127804855:web:9c5de068a81c2db2a8ac32",
  measurementId: "G-G9JM655H62"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

const FIRESTORE_COLLECTION = "products_inventory"; 
let ALL_DATA = []; 

// Состояния фильтров
let activeQuantityFilter = 'none'; // По умолчанию: Нет фильтрации по количеству
let activeThirdNumFilter = null; 
let activeFirstNumFilter = null; 
let activeAspectFilter = null; 

// Диапазоны для рендеринга рядов
let MIN_THIRD_NUM = 0;
let MAX_THIRD_NUM = 0;
let MIN_FIRST_NUM = 0;
let MAX_FIRST_NUM = 0;
let MIN_ASPECT_NUM = 0;
let MAX_ASPECT_NUM = 0;


// --- FIELD MAP (Марка/Модель объединены, Сезон скрыт) ---
const FIELD_MAP = [
    { key: 'size',      header: 'Размер' },
    { key: 'brand_model_combined', header: 'Марка / Модель' }, // Объединенное поле
    { key: 'quantity_price_combined', header: 'Кол-во / Цена' },
    // Поля N и C используются только для стилей
];

const statusDiv = document.getElementById('status');
const dataContainer = document.getElementById('dataTableContainer');
const loadDataBtn = document.getElementById('loadDataBtn');
const seasonToggle = document.getElementById('seasonToggle');
const quantityFilterRangeDiv = document.getElementById('quantityFilterRange');
const thirdNumFilterDiv = document.getElementById('thirdNumFilter'); 
const firstNumFilterDiv = document.getElementById('firstNumFilter'); 
const aspectFilterRangeDiv = document.getElementById('aspectFilterRange'); 


// =========================================================
// I. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// =========================================================

function updateStatus(message, isError = false) {
    statusDiv.textContent = message;
    statusDiv.className = isError ? 'error' : 'info';
}

function parseSize(sizeString) {
    if (!sizeString || typeof sizeString !== 'string') {
        return [0, 0, 0];
    }
    const parts = sizeString.split('/').map(p => parseInt(p.trim(), 10));
    return [
        parts[0] || 0, // [0] Первое
        parts[1] || 0, // [1] Центральное
        parts[2] || 0  // [2] Третье
    ];
}

function customSizeSorter(a, b) { 
    const sizeA = parseSize(a.size);
    const sizeB = parseSize(b.size);

    if (sizeA[2] !== sizeB[2]) { return sizeA[2] - sizeB[2]; }
    if (sizeA[0] !== sizeB[0]) { return sizeA[0] - sizeB[0]; }
    return sizeA[1] - sizeB[1];
}

function getQuantity(item) {
    const q = item.quantity;
    return typeof q === 'number' ? q : parseInt(q, 10) || 0;
}

function initializeThirdNumRange(data) {
    const thirdSizes = data.map(item => parseSize(item.size)[2]).filter(size => size > 0);
    MIN_THIRD_NUM = thirdSizes.length ? Math.min(...thirdSizes) : 0;
    MAX_THIRD_NUM = thirdSizes.length ? Math.max(...thirdSizes) : 0;
}

function initializeFirstNumRange(data) {
    const firstSizes = data.map(item => parseSize(item.size)[0]).filter(size => size > 0);
    MIN_FIRST_NUM = firstSizes.length ? Math.min(...firstSizes) : 0;
    MAX_FIRST_NUM = firstSizes.length ? Math.max(...firstSizes) : 0;
}

function initializeAspectRange(data) {
    const aspectSizes = data.map(item => parseSize(item.size)[1]).filter(size => size > 0);
    MIN_ASPECT_NUM = aspectSizes.length ? Math.min(...aspectSizes) : 0;
    MAX_ASPECT_NUM = aspectSizes.length ? Math.max(...aspectSizes) : 0;
    MIN_ASPECT_NUM = Math.floor(MIN_ASPECT_NUM / 5) * 5; 
    MAX_ASPECT_NUM = Math.ceil(MAX_ASPECT_NUM / 5) * 5; 
}


// =========================================================
// II. ФУНКЦИИ РЕНДЕРИНГА
// =========================================================

function renderTable(data) {
    dataContainer.innerHTML = ''; 
    if (data.length === 0) {
        dataContainer.innerHTML = '<p>Нет данных для отображения, соответствующих фильтрам.</p>';
        return;
    }
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = table.createTHead();
    const headerRow = thead.insertRow();
    
    // Рендеринг заголовков
    FIELD_MAP.forEach(field => {
        let th = document.createElement('th');
        th.textContent = field.header; 
        headerRow.appendChild(th);
    });

    const tbody = table.createTBody();
    
    // Рендеринг тела таблицы
    data.forEach(item => {
        const row = tbody.insertRow();
        
        const currentSeason = (item.season || '').toString().trim().toLowerCase();
        
        FIELD_MAP.forEach(field => {
            const cell = row.insertCell();
            const value = item[field.key];
            
            if (field.key === 'size') {
                // УСЛОВНЫЕ СТИЛИ ДЛЯ SIZE (N/C)
                let text = (value || '');
                let styleClasses = [];

                if (item.n_field) {
                    styleClasses.push('size-n-data');
                }
                if (item.c_field) {
                    styleClasses.push('size-c-data');
                }
                
                if (styleClasses.length > 0) {
                    cell.innerHTML = `<span class="${styleClasses.join(' ')}">${text}</span>`;
                } else {
                    cell.textContent = text;
                }

            } else if (field.key === 'brand_model_combined') {
                // ОБЪЕДИНЕНИЕ BRAND и MODEL
                const brand = item.brand || '';
                const model = item.model || '';
                
                // УСЛОВНЫЕ СТИЛИ ДЛЯ MODEL (Сезон)
                let modelClass = 'model-data';
                if (currentSeason === 'зима') {
                    modelClass += ' model-winter';
                } else if (currentSeason === 'лето') {
                    modelClass += ' model-summer';
                }
                
                cell.innerHTML = `
                    <div>${brand}</div>
                    <div class="${modelClass}">${model}</div>
                `;

            } else if (field.key === 'quantity_price_combined') {
                // ОБЪЕДИНЕНИЕ QUANTITY и PRICE
                
                const quantity = item.quantity !== null ? item.quantity : '';
                const price = item.calculatedPrice !== null ? item.calculatedPrice.toFixed(2) : ''; 
                
                cell.innerHTML = `
                    <div>${quantity}</div>
                    <div class="price-data">${price}</div>
                `;

            } else {
                cell.textContent = value || '';
            }
        });
    });
    dataContainer.appendChild(table);
}

function renderQuantityFilter() {
    const items = quantityFilterRangeDiv.querySelectorAll('.range-item');
    items.forEach(item => {
        item.classList.remove('active-filter');
        if (item.dataset.quantityValue === activeQuantityFilter) {
            item.classList.add('active-filter');
        }
    });
}

/** Внутренний механизм рендеринга ряда размера (для Третьего и Центрального) */
function renderSizeRangeInternal(container, currentData, minVal, maxVal, step, sizeIndex, activeFilterState, clickHandler) {
    container.innerHTML = ''; 
    if (minVal === 0) return;

    const presentSizes = new Set(currentData.map(item => parseSize(item.size)[sizeIndex]));

    for (let i = minVal; i <= maxVal; i += step) {
        if (i === 0 && step !== 1) continue;
        
        if (!presentSizes.has(i)) continue;

        const item = document.createElement('div');
        item.classList.add('range-item');
        item.textContent = i;
        item.dataset.value = i;

        if (activeFilterState === i) {
            item.classList.add('active-filter');
        } else {
            item.classList.add('available');
        }
        item.addEventListener('click', clickHandler);
        container.appendChild(item);
    }
}

// --- РЯД 1: Третье число (size[2]) ---
function renderThirdNumFilter(currentData) {
    const container = thirdNumFilterDiv;
    const isDisabled = activeQuantityFilter === 'none';
    container.classList.toggle('disabled-filter', isDisabled);

    if (isDisabled) {
        container.innerHTML = '';
        return;
    }
    
    renderSizeRangeInternal(container, currentData, MIN_THIRD_NUM, MAX_THIRD_NUM, 1, 2, activeThirdNumFilter, handleThirdNumClick);
}

// --- РЯД 2: Первое число (size[0]) ---
function renderFirstNumFilter(currentData) {
    const container = firstNumFilterDiv;
    const isDisabled = activeThirdNumFilter === null || activeQuantityFilter === 'none';
    container.classList.toggle('disabled-filter', isDisabled);

    if (isDisabled) {
        container.innerHTML = '';
        return;
    }
    
    const minVal = MIN_FIRST_NUM;
    const maxVal = MAX_FIRST_NUM;
    const step = 10;
    const activeFilterState = activeFirstNumFilter;
    const clickHandler = handleFirstNumClick;
    
    container.innerHTML = '';
    if (minVal === 0) return;

    const presentFirstNums = Array.from(new Set(currentData.map(item => parseSize(item.size)[0])))
        .filter(n => n >= minVal && n <= maxVal)
        .sort((a, b) => a - b);

    let nextValueToRender = minVal;
    
    while (true) {
        const actualValue = presentFirstNums.find(num => num >= nextValueToRender);

        if (!actualValue || actualValue > maxVal) {
            break;
        }

        const item = document.createElement('div');
        item.classList.add('range-item');
        item.textContent = actualValue;
        item.dataset.value = actualValue;

        if (activeFilterState === actualValue) {
            item.classList.add('active-filter');
        } else {
            item.classList.add('available');
        }
        item.addEventListener('click', clickHandler);
        container.appendChild(item);

        nextValueToRender = actualValue + step;
    }
}

// --- РЯД 3: Центральное число (size[1]) ---
function renderAspectFilter(currentData) {
    const container = aspectFilterRangeDiv;
    const isDisabled = activeFirstNumFilter === null || activeQuantityFilter === 'none';
    container.classList.toggle('disabled-filter', isDisabled);

    if (isDisabled) return;
    
    renderSizeRangeInternal(container, currentData, MIN_ASPECT_NUM, MAX_ASPECT_NUM, 5, 1, activeAspectFilter, handleAspectFilterClick);
}


// =========================================================
// III. ОБРАБОТЧИКИ КЛИКОВ
// =========================================================

function handleQuantityClick(event) {
    const clickedValue = event.target.dataset.quantityValue;
    
    if (clickedValue) {
        if (activeQuantityFilter === clickedValue) {
            activeQuantityFilter = 'none'; 
        } else {
            activeQuantityFilter = clickedValue;
        }
        
        if (activeQuantityFilter === 'none') {
            activeThirdNumFilter = null;
            activeFirstNumFilter = null;
            activeAspectFilter = null;
        }
        
        applyFilterAndRender();
    }
}

function handleThirdNumClick(event) {
    if (!event.target.dataset.value) return; 
    const clickedValue = parseInt(event.target.dataset.value, 10);
    
    activeThirdNumFilter = (activeThirdNumFilter === clickedValue) ? null : clickedValue;
    
    if (activeThirdNumFilter === null) {
        activeFirstNumFilter = null; 
        activeAspectFilter = null;
        firstNumFilterDiv.innerHTML = '';
    }
    applyFilterAndRender();
}

function handleFirstNumClick(event) {
    if (activeThirdNumFilter === null || !event.target.dataset.value) return; 
    const clickedValue = parseInt(event.target.dataset.value, 10);
    
    activeFirstNumFilter = (activeFirstNumFilter === clickedValue) ? null : clickedValue;
    
    if (activeFirstNumFilter === null) {
        activeAspectFilter = null;
    }

    applyFilterAndRender();
}

function handleAspectFilterClick(event) {
    if (activeFirstNumFilter === null || !event.target.dataset.value) return; 
    const clickedValue = parseInt(event.target.dataset.value, 10);
    activeAspectFilter = (activeAspectFilter === clickedValue) ? null : clickedValue;
    applyFilterAndRender();
}


// =========================================================
// IV. ГЛАВНАЯ ЛОГИКА ФИЛЬТРАЦИИ И ЗАГРУЗКИ
// =========================================================

async function fetchAllDataFromFirestore() {
    updateStatus("Запрос данных из базы...");
    loadDataBtn.disabled = true;
    ALL_DATA = []; 

    try {
        const snapshot = await db.collection(FIRESTORE_COLLECTION).get();
        snapshot.forEach(doc => { ALL_DATA.push(doc.data()); });

        if (ALL_DATA.length > 0) {
            initializeThirdNumRange(ALL_DATA);
            initializeFirstNumRange(ALL_DATA);
            initializeAspectRange(ALL_DATA);
            updateStatus(`Успешно загружено ${ALL_DATA.length} записей.`);
        } else {
            updateStatus(`Коллекция "${FIRESTORE_COLLECTION}" пуста.`, false);
        }
    } catch (error) {
        console.error("Ошибка при получении данных:", error);
        updateStatus(`Ошибка: Не удалось загрузить данные из Firestore.`, true);
    } finally {
        loadDataBtn.disabled = false;
    }
}

function applyFilterAndRender() {
    let finalFilteredData = ALL_DATA;
    let filterMultiplier = 1; 
    let filterOffset = 0;

    // 1. ФИЛЬТР Сезона
    const targetSeason = seasonToggle.checked ? 'Лето' : 'Зима'; 
    finalFilteredData = finalFilteredData.filter(item => (item.season || '').toString().trim().toLowerCase() === targetSeason.toLowerCase());
    
    // 2. ГЛАВНЫЙ ФИЛЬТР: Количества
    if (activeQuantityFilter !== 'none') {
        switch (activeQuantityFilter) {
            case '1+': 
                filterOffset = 100;
                finalFilteredData = finalFilteredData.filter(item => {
                    const q = getQuantity(item);
                    return q >= 1 && q !== 2 && q !== 4;
                }); 
                break;
            case '2+': 
                filterMultiplier = 2;
                filterOffset = 300;
                finalFilteredData = finalFilteredData.filter(item => { 
                    const q = getQuantity(item); 
                    return q >= 2 && q !== 4; 
                }); 
                break;
            case '4+': 
                filterMultiplier = 4;
                filterOffset = 500;
                finalFilteredData = finalFilteredData.filter(item => getQuantity(item) >= 4); 
                break;
        }
    }

    // 3. КАСКАДНЫЕ ФИЛЬТРЫ РАЗМЕРА
    if (activeThirdNumFilter !== null) {
        finalFilteredData = finalFilteredData.filter(item => parseSize(item.size)[2] === activeThirdNumFilter);
    }
    if (activeFirstNumFilter !== null) {
        finalFilteredData = finalFilteredData.filter(item => parseSize(item.size)[0] === activeFirstNumFilter);
    }
    if (activeAspectFilter !== null) {
        finalFilteredData = finalFilteredData.filter(item => parseSize(item.size)[1] === activeAspectFilter);
    }
    
    // 4. РАСЧЕТ ЦЕНЫ
    finalFilteredData = finalFilteredData.map(item => {
        const originalPrice = parseFloat(item.price) || 0;
        let calculatedPrice = originalPrice * filterMultiplier + filterOffset;

        return {
            ...item,
            calculatedPrice: calculatedPrice
        };
    });

    // 5. СОРТИРОВКА
    finalFilteredData.sort(customSizeSorter);
    
    // 6. Обновление UI
    renderQuantityFilter(); 
    renderThirdNumFilter(finalFilteredData);
    renderFirstNumFilter(finalFilteredData);
    renderAspectFilter(finalFilteredData);
    
    if (ALL_DATA.length > 0) {
        updateStatus(`Отображается ${finalFilteredData.length} из ${ALL_DATA.length} записей (${targetSeason}).`);
    }

    renderTable(finalFilteredData);
}

async function fetchAndFilterData() {
    if (ALL_DATA.length === 0) {
        await fetchAllDataFromFirestore();
    }
    applyFilterAndRender();
}


// =========================================================
// V. ПРИВЯЗКА СОБЫТИЙ
// =========================================================

document.addEventListener('DOMContentLoaded', fetchAndFilterData);
loadDataBtn.addEventListener('click', fetchAndFilterData);
seasonToggle.addEventListener('change', applyFilterAndRender);
quantityFilterRangeDiv.addEventListener('click', handleQuantityClick);