import subprocess

size = 1024
draw = [
    "fill #141B2E rectangle 0,0 1024,1024",
    "fill #F2B84B roundrectangle 40,40 984,984 120,120",
    "fill #141B2E roundrectangle 66,66 958,958 100,100",
    "fill #F2B84B circle 512,500 512,118",
    "fill #E9C79C polygon 300,470 280,290 400,390 512,250 624,390 744,290 724,470",
    "fill #E9A9A0 polygon 310,420 290,320 385,395 330,450",
    "fill #E9A9A0 polygon 714,420 734,320 639,395 694,450",
    "fill #EDD2AB ellipse 512,540 220,200 0,360",
    "fill #FFF9EC circle 350,320 350,235",
    "fill #FFF9EC circle 430,270 430,180",
    "fill #FFF9EC circle 512,250 512,160",
    "fill #FFF9EC circle 594,270 594,180",
    "fill #FFF9EC circle 674,320 674,235",
    "fill #FFF9EC circle 300,390 300,325",
    "fill #FFF9EC circle 724,390 724,325",
    "fill #FFF9EC roundrectangle 285,355 739,415 30,30",
    "fill #141B2E ellipse 430,530 30,44 0,360",
    "fill #141B2E ellipse 594,530 30,44 0,360",
    "fill #FFF9EC circle 442,515 442,505",
    "fill #FFF9EC circle 606,515 606,505",
    "fill #E5484D polygon 486,600 538,600 512,628",
    "stroke #141B2E stroke-width 11 line 512,628 512,662",
    "stroke #141B2E stroke-width 11 line 512,662 460,700",
    "stroke #141B2E stroke-width 11 line 512,662 564,700",
    "stroke #141B2E stroke-width 8 line 300,600 380,615",
    "stroke #141B2E stroke-width 8 line 300,635 380,635",
    "stroke #141B2E stroke-width 8 line 724,600 644,615",
    "stroke #141B2E stroke-width 8 line 724,635 644,635",
]
args = ['convert', '-size', f'{size}x{size}', 'xc:none']
for d in draw:
    args += ['-draw', d]
args += ['assets/icon.png']
subprocess.run(args, check=True)
print('wrote assets/icon.png')
