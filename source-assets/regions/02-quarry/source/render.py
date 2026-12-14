import os,bpy
from pathlib import Path
s=bpy.context.scene
def render(view):
 cam,framesize,samples,show,output=view.split(':')
 s.camera=bpy.data.objects['QA-'+cam]
 s.cycles.samples=int(samples)
 for c in bpy.data.collections:
  if c.name.startswith('06 '):c.hide_render=show!='1'
 s.render.resolution_x=int(framesize);s.render.resolution_y=round(int(framesize)*5/7)
 s.render.use_border=show=="c";s.render.use_crop_to_border=s.render.use_border
 s.render.border_min_x=.25;s.render.border_max_x=.75;s.render.border_min_y=.25;s.render.border_max_y=.75
 s.render.filepath=str(Path(output).resolve())
 bpy.ops.render.render(write_still=True)
for view in os.environ.get('SHOTS','').split(','):
 if view:render(view)
