import sharp from "sharp";
const img = sharp("public/Logo.svg").resize(4358, 4358);
const { info } = await img.trim({ threshold: 10 }).toBuffer({ resolveWithObject: true });
console.log(JSON.stringify(info));
