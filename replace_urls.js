const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'dashboard-flecharoja', 'src');
const oldUrl = 'https://flecha-roja-satisfaccion.onrender.com';
const newUrl = 'http://localhost:3000';

function replaceInDir(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            replaceInDir(fullPath);
        } else if (fullPath.endsWith('.js') || fullPath.endsWith('.jsx') || fullPath.endsWith('.ts') || fullPath.endsWith('.tsx')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            if (content.includes(oldUrl)) {
                content = content.split(oldUrl).join(newUrl);
                fs.writeFileSync(fullPath, content, 'utf8');
                console.log(`Replaced in ${fullPath}`);
            }
        }
    }
}

replaceInDir(srcDir);
console.log("Reemplazo completado.");
