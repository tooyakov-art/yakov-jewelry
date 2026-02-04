const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Создаем директории
const DIRS = {
  images: path.join(__dirname, 'images'),
  data: __dirname
};

Object.values(DIRS).forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Утилита для скачивания
function download(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    client.get(url, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

// Скачать изображение
function downloadImage(url, filename) {
  return new Promise((resolve, reject) => {
    const filepath = path.join(DIRS.images, filename);
    if (fs.existsSync(filepath)) {
      console.log(`  ✓ Уже есть: ${filename}`);
      return resolve(filename);
    }
    
    const client = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(filepath);
    
    client.get(url, res => {
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log(`  ✓ Скачано: ${filename}`);
        resolve(filename);
      });
    }).on('error', err => {
      fs.unlink(filepath, () => reject(err));
    });
  });
}

// HTML парсер каталога
function parseHTML(html) {
  const products = [];
  
  // Находим блок с товарами
  const ulIndex = html.indexOf('<ul class="products');
  if (ulIndex < 0) return products;
  
  const ulEnd = html.indexOf('</ul>', ulIndex);
  const productsBlock = html.substring(ulIndex, ulEnd);
  
  // Разбиваем на товары
  const items = productsBlock.split(/<li class="product/).slice(1);
  
  items.forEach(item => {
    const liContent = '<li class="product' + item;
    
    // Ссылка
    const linkMatch = liContent.match(/<a[^>]+href="([^"]+)"[^>]*class="woocommerce-LoopProduct-link/);
    if (!linkMatch) return;
    
    const url = linkMatch[1];
    
    // Название
    const titleMatch = liContent.match(/<div class="woocommerce-loop-product__title">(.*?)<\/div>/);
    const title = titleMatch ? titleMatch[1].trim() : '';
    
    // Цена
    const priceMatch = liContent.match(/<bdi>([0-9\s]+)&nbsp;/);
    const price = priceMatch ? priceMatch[1].replace(/\s/g, '') : null;
    
    // Караты
    const caratMatch = liContent.match(/<div class="hits-section__carat-text">\s*([0-9,]+)\s*карат/);
    const carat = caratMatch ? caratMatch[1] : null;
    
    // Изображение
    const imgMatch = liContent.match(/<img[^>]+src="([^"]+)"/);
    const image = imgMatch ? imgMatch[1] : null;
    
    // Артикул
    const skuMatch = liContent.match(/data-product_sku="([^"]+)"/);
    const sku = skuMatch ? skuMatch[1] : null;
    
    if (title && url) {
      products.push({ title, url, price, carat, image, sku });
    }
  });
  
  return products;
}

// Парсинг детальной страницы
async function parseProductDetails(url) {
  const html = await download(url);
  const details = { url };
  
  // Характеристики
  const specs = {};
  
  // Цвет золота
  const colorMatch = html.match(/Цвет золота:\s*([^<]+)/);
  if (colorMatch) specs['Цвет золота'] = colorMatch[1].trim();
  
  // Проба
  const probeMatch = html.match(/Проба золота:\s*([^<]+)/);
  if (probeMatch) specs['Проба'] = probeMatch[1].trim();
  
  // Вес изделия
  const weightMatch = html.match(/Вес изделия:\s*([^<]+)/);
  if (weightMatch) specs['Вес'] = weightMatch[1].trim();
  
  // Центральные камни
  const stoneMatch = html.match(/Центральные камни:\s*([^<]+)/);
  if (stoneMatch) specs['Камни'] = stoneMatch[1].trim();
  
  // Вес камней
  const stoneWeightMatch = html.match(/Вес:\s*([0-9,]+)\s*кт/);
  if (stoneWeightMatch) specs['Вес камней'] = stoneWeightMatch[1] + ' кт';
  
  // Цвет
  const colorStoneMatch = html.match(/Цвет:\s*([^<]+)/);
  if (colorStoneMatch) specs['Цвет камня'] = colorStoneMatch[1].trim();
  
  // Чистота
  const clarityMatch = html.match(/Чистота:\s*([^<]+)/);
  if (clarityMatch) specs['Чистота'] = clarityMatch[1].trim();
  
  if (Object.keys(specs).length > 0) {
    details.specs = specs;
  }
  
  // Все изображения
  const images = [];
  const imgRegex = /<img[^>]+src="(https:\/\/st-ones\.ru\/wp-content\/uploads\/[^"]+)"/g;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const imgUrl = match[1].split('?')[0]; // убираем query params
    if (!images.includes(imgUrl) && imgUrl.match(/\.(webp|jpg|jpeg|png)$/i)) {
      images.push(imgUrl);
    }
  }
  details.images = images.slice(0, 5); // максимум 5 изображений
  
  return details;
}

// Главная функция
async function main() {
  console.log('🔍 Начинаю парсинг st-ones.ru...\n');
  
  const baseUrl = 'https://st-ones.ru/product-category/kolcza/';
  let allProducts = [];
  
  // Парсим все страницы каталога
  let page = 1;
  let hasMore = true;
  
  while (hasMore) {
    const pageUrl = page === 1 ? baseUrl : `${baseUrl}page/${page}/`;
    console.log(`\n📋 Страница ${page}: ${pageUrl}`);
    
    try {
      const catalogHTML = await download(pageUrl);
      const products = parseHTML(catalogHTML);
      
      if (products.length === 0) {
        hasMore = false;
        break;
      }
      
      console.log(`   Найдено: ${products.length} товаров`);
      allProducts = allProducts.concat(products);
      
      // Проверяем есть ли следующая страница
      hasMore = catalogHTML.includes(`/page/${page + 1}/`);
      page++;
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (err) {
      console.log(`   ✗ Ошибка: ${err.message}`);
      hasMore = false;
    }
  }
  
  console.log(`\n✓ Всего товаров: ${allProducts.length}\n`);
  
  // Парсим детали и скачиваем изображения
  for (let i = 0; i < allProducts.length; i++) {
    const product = allProducts[i];
    console.log(`\n[${i + 1}/${allProducts.length}] ${product.title}`);
    console.log(`   SKU: ${product.sku || 'N/A'} | Цена: ${product.price || 'N/A'}₽ | Караты: ${product.carat || 'N/A'}`);
    
    try {
      // Получаем детали
      const details = await parseProductDetails(product.url);
      
      // Скачиваем изображения
      if (details.images && details.images.length > 0) {
        const downloadedImages = [];
        for (let j = 0; j < details.images.length; j++) {
          const imgUrl = details.images[j];
          const ext = imgUrl.split('.').pop().toLowerCase();
          const filename = `${product.sku || i}_${j}.${ext}`;
          try {
            const localPath = await downloadImage(imgUrl, filename);
            downloadedImages.push(localPath);
          } catch (err) {
            console.log(`  ✗ Ошибка скачивания: ${err.message}`);
          }
        }
        details.localImages = downloadedImages;
      }
      
      // Объединяем данные
      allProducts[i] = { ...product, ...details };
      
      // Задержка между запросами
      await new Promise(resolve => setTimeout(resolve, 800));
      
    } catch (err) {
      console.log(`  ✗ Ошибка парсинга: ${err.message}`);
    }
  }
  
  // Сохраняем JSON
  const dataPath = path.join(DIRS.data, 'data.json');
  fs.writeFileSync(dataPath, JSON.stringify(allProducts, null, 2), 'utf8');
  
  console.log(`\n✅ Парсинг завершён!`);
  console.log(`📦 Товаров: ${allProducts.length}`);
  console.log(`📁 Данные: ${dataPath}`);
  console.log(`🖼️  Изображения: ${DIRS.images}`);
  
  // Статистика
  const withImages = allProducts.filter(p => p.localImages && p.localImages.length > 0).length;
  const withSpecs = allProducts.filter(p => p.specs).length;
  console.log(`\n📊 Статистика:`);
  console.log(`   - С изображениями: ${withImages}`);
  console.log(`   - С характеристиками: ${withSpecs}`);
}

main().catch(err => {
  console.error('\n❌ Критическая ошибка:', err);
  process.exit(1);
});
