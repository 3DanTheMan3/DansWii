t=open('/home/claude/sculpt/people.tpl.js').read()
for k,f in (('@@HEAD@@','peop_head.js'),('@@BODY@@','peop_body.js'),('@@DRAW@@','peop_draw.js')):
    assert k in t; t=t.replace(k+'\n',open('/home/claude/sculpt/'+f).read())
a="q = V.norm(q); return [V.mad(V.mad(s, n, x), q, y), h]; },"
assert a in t; t=t.replace(a,"q = V.norm(q); return [V.mad(V.mad(s, n, x), q, y), h, q]; },")
open('/home/claude/parlor/people.js','w').write(t)
