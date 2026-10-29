// mock 图片地址生成器：后续替换真实图片时，只需把 mgImg 调用点换成真实 src
export const mgImg = (prompt, size = "landscape_16_9") =>
    `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(prompt)}&image_size=${size}`;
