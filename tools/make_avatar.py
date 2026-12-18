# Уменьшает утверждённую картинку IDEA FORGE до аватара 256x256.
# blender.exe --background --python tools/make_avatar.py -- исходник.png результат.png
import bpy, sys
src, dst = sys.argv[sys.argv.index("--") + 1:][:2]
img = bpy.data.images.load(src)
img.scale(256, 256)
img.filepath_raw = dst
img.file_format = "PNG"
img.save()
print("AVATAR OK")
