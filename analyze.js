const fs = require('fs');
const html = fs.readFileSync('page.html', 'utf8');

// Находим блок с товарами
const ulIndex = html.indexOf('<ul class="products');
const ulEnd = html.indexOf('</ul>', ulIndex);

if (ulIndex > 0) {
  const productsBlock = html.substring(ulIndex, ulEnd + 5);
  
  // Находим первый товар
  const firstLi = productsBlock.indexOf('<li');
  const firstLiEnd = productsBlock.indexOf('</li>', firstLi);
  
  const sample = productsBlock.substring(firstLi, firstLiEnd + 5);
  
  console.log('=== СТРУКТУРА ТОВАРА ===\n');
  console.log(sample);
  
  // Ищем ссылку на товар
  const linkMatch = sample.match(/<a[^>]+href="([^"]+)"[^>]*class="woocommerce-LoopProduct-link/);
  if (linkMatch) {
    console.log('\n✓ Ссылка:', linkMatch[1]);
  }
  
  // Ищем название
  const titleMatch = sample.match(/<h2[^>]*class="woocommerce-loop-product__title"[^>]*>(.*?)<\/h2>/);
  if (titleMatch) {
    console.log('✓ Название:', titleMatch[1].trim());
  }
  
  // Ищем цену
  const priceMatch = sample.match(/<span class="woocommerce-Price-amount[^>]*>(.*?)<\/span>/);
  if (priceMatch) {
    console.log('✓ Цена HTML:', priceMatch[1]);
  }
}
