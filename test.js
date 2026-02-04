const https = require('https');
const fs = require('fs');

https.get('https://st-ones.ru/product-category/kolcza/', res => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    fs.writeFileSync('page.html', data, 'utf8');
    console.log('Сохранено в page.html');
    
    // Проверяем структуру
    const prodMatch = data.match(/<ul class="products[^>]*>/);
    if (prodMatch) {
      console.log('✓ Нашёл <ul class="products">');
    }
    
    const liMatch = data.match(/<li[^>]*product/g);
    console.log(`Найдено <li> с "product": ${liMatch ? liMatch.length : 0}`);
    
    if (liMatch) {
      const sample = data.substring(data.indexOf('<li'), data.indexOf('<li') + 800);
      console.log('\n--- Образец ---');
      console.log(sample);
    }
  });
});
