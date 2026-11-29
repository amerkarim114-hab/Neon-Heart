# Neon Heart

An animated neon heart: the outline draws itself, then 22 nested layers glow in, blue outside to violet to orange-pink in the centre, over a purple glow with small floating hearts. Two versions:

- `my_heart.py` is Python with NumPy and Matplotlib. Run `python my_heart.py` to watch it, or `python my_heart.py --save` to write `heart.gif` and `heart.png`.
- `index.html` is a page that shows the rendered `heart.gif`, for GitHub Pages.

## Credit
The idea and the opening code (the imports and the `heart_curve` parametric formula) come from the reel by **Hellsd1** on Facebook: https://www.facebook.com/reel/1151920821064711/

The reel only shows the first lines of the script. The pen drawn with rotating circles (Fourier series), the layers, the palette, the glow and the page were written for this project. Not affiliated with the original creator.

## Requirements
`pip install numpy matplotlib pillow`

By Amer Karim.
