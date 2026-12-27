#!/usr/bin/env python3
"""Bengali destination plates, shop fascia, stock, blinds and screened windows."""
import random
from math import cos, pi, sin
from paint import Atlas, panel, label, IVORY, MANGO, DARK, CORAL, BENGALI, MONO

rng = random.Random(1937)
choice = rng.choice
rand = rng.randint
RED = '#b92c22'
BLUE = '#193b61'
GREEN = '#046348'


def guide(title, roman, code, colour):
    img, d = panel(506, 210, colour)
    ink = DARK if colour == MANGO else IVORY
    d.rounded_rectangle((7, 7, 498, 202), radius=16, outline=ink, width=6)
    if code:
        label(d, (196, 77), title, 81, ink, BENGALI, 322)
        label(d, (196, 156), roman, 49, ink, maxw=314)
        d.rounded_rectangle((375, 26, 477, 86), 8, fill=ink)
        label(d, (426, 55), code, 48, colour, MONO, 88)
        d.polygon([(414, 182), (414, 136), (389, 136), (426, 97),
                   (463, 136), (438, 136), (438, 182)], fill=ink)
    else:
        label(d, (253, 75), title, 82, ink, BENGALI, 447)
        label(d, (253, 160), roman, 48, ink, maxw=443)
    return img


def shop(i, title, sub, colour, text):
    img, d = panel(506, 126, colour)
    d.rectangle((4, 4, 501, 121), outline=text, width=3)
    d.rectangle((10, 86, 495, 116), fill=text)
    label(d, (253, 49), title, 62, text, BENGALI, 450)
    label(d, (253, 101), sub, 24, colour, BENGALI, 475)
    if i%3 == 0:
        for x in [28, 478]:
            d.ellipse((x-11, 30, x+11, 52), fill=MANGO)
    return img


def window(i):
    img, d = panel(329, 322, '#382d22')
    frame = choice(['#615244', '#5a6257', '#a3adaa', '#40555c'])
    light = choice(['#baa17c', '#aa9582', '#89a5a1', '#59887e'])
    for row in range(312):
        for x in range(2):
            f = (1-row/400)*rand(92, 102)/100
            d.line((x*157+5, row, x*157+161, row), tuple(int(c*f) for c in (56, 73, 74)))
    for x in [21, 198]:
        if rng.random()<.64:
            for j in range(16):
                f = (.35+.24*sin(j*2))*rand(91, 115)/100
                col = tuple(int(f*int(light[k:k+2],16)) for k in [1,3,5])
                d.polygon([(x+j*7, 27), (x+j*7+9, 27), (x+10+j*5, 301),
                           (x+j*5, 301)], fill=col)
    for x in [0, 156, 303]:
        d.rectangle((x, 0, x+23, 322), '#222825')
        d.rectangle((x+4, 2, x+18, 322), frame)
    d.rectangle((6, 4, 321, 15), frame)
    d.rectangle((6, 57, 321, 71), frame)
    d.rectangle((6, 304, 321, 317), frame)
    for x in range(30, 310, 29):
        d.line((x, 12, x, 305), '#202124', 5)
        d.line((x+3, 12, x+3, 305), '#777267', 2)
    for y in range(57, 301, 48):
        d.line((14, y, 313, y), '#2a2a25', 5)
        if i%3:
            for j in range(4):
                x = 20+j*72
                d.arc((x, y-26, x+68, y+14), 0, 180, '#302e2a', 5)
    return img


def interior(i):
    img, d = panel(505, 383, '#211e18')
    c = ['#905029','#aa713c','#c2a661','#c5bca3','#44705f','#885a33','#3f596b',
         '#be9a2b','#b62522','#a1a89a','#d8bd70','#335253','#8a8643']
    if i >= 2:
        for j in range(0, 383, 8):
            z = rand(73, 116)/100
            rgb = (61, 105, 96) if i==2 else (134, 71, 47)
            d.rectangle((0, j, 505, j+6), tuple(int(z*v) for v in rgb))
            d.line((0, j+1, 505, j+1), tuple(int(1.39*v) for v in rgb), 2)
        for j in range(51):
            x, y = rand(0, 505),rand(230, 380)
            d.line((x,y,x+rand(1,32),y+rand(-3,3)), '#523725', 2)
        d.rectangle((11, 352, 492, 371), '#4f4e49')
        for x in [124, 381]:
            d.rectangle((x, 331, x+42, 341), '#26332f')
            d.rectangle((x+7, 334, x+35, 339), '#c5bda1')
    else:
        for j in range(5):
            y = 69+j*72
            x = 0
            while x < 492:
                w, h, col = rand(13,34), rand(22,62), choice(c)
                d.rounded_rectangle((x, y-h, x+w, y), radius=rand(1,5), fill=col)
                d.rectangle((x+2, y-h+6, x+w-3, y-h+15), choice(c))
                d.line((x+3, y-h+17, x+w-2, y-h+17), '#e1d8bd', 2)
                d.line((x+w-2, y-h+4, x+w-2, y-3), '#60392a', 2)
                x += w+rand(1,5)
            d.rectangle((0, y, 505, y+6), '#73523d')
            d.line((0, y, 505, y), '#b19070', 2)
        for x in range(0, 498, 123):
            d.rectangle((x, 0, x+8, 382), '#372723')
    return img


def street():
    atlas=Atlas(2048)
    guides=[('route0','ভাঙ্গা','BHANGA','01',GREEN),
            ('market','সামনে বাজার','SLOW • MARKET','', MANGO),
            ('river0','কুমার সেতু','KUMAR BRIDGE','', GREEN),
            ('finish500','গন্তব্য ৫০০ মি','FINISH  500 m','',BLUE),
            ('finish100','গন্তব্য ১০০ মি','FINISH  100 m','',BLUE),
            ('finish','গন্তব্য','FINISH','',GREEN),
            ('route1','পটুয়াখালী','PATUAKHALI','02',GREEN),
            ('river1','পায়রা সেতু','PAYRA BRIDGE','',GREEN),
            ('route2','কাপ্তাই','KAPTAI','03',GREEN),
            ('river2','কর্ণফুলী সেতু','KARNAPHULI BRIDGE','',GREEN),
            ('bend','সামনে বাঁক','SLOW • BENDS','',MANGO),
            ('hill','পাহাড়ি পথ','HILL ROAD','',MANGO)]
    for i,(key,*args) in enumerate(guides):
        atlas.tile(key,3+512*(i%4),3+218*(i//4), guide(*args))
    shops=[
        ('রাঙা চা ঘর','চা ও নাস্তা',RED,IVORY),
        ('পলাশ মিষ্টান্ন','দই ও মিষ্টি',BLUE,MANGO),
        ('ধানসিঁড়ি বাজার','চাল ডাল মসলা',GREEN,IVORY),
        ('কদম ফার্মেসি','ওষুধ পাওয়া যায়',IVORY,GREEN),
        ('মেঘের ছায়া','খাবার হোটেল',MANGO,RED),
        ('রোদেলা ফল ঘর','তাজা ফল',RED,MANGO),
        ('নীল পাতা স্টোর','মুদি ও মনিহারি',IVORY,BLUE),
        ('ঝিলিক ইলেকট্রিক','বৈদ্যুতিক সরঞ্জাম',BLUE,IVORY),
        ('ঘুড়ি বস্ত্রালয়','শাড়ি লুঙ্গি গামছা',CORAL,DARK),
        ('সবুজ ভাতঘর','সকাল দুপুর রাত',GREEN,MANGO),
        ('বকুল টেলিকম','মোবাইল সেবা',MANGO,BLUE),
        ('তরঙ্গ গ্যারেজ','মোটর মেরামত',IVORY,RED)]
    for i,args in enumerate(shops):
        atlas.tile('shop'+str(i), 3+i%4*512, 657+i//4*133, shop(i,*args))
    for i in range(4):
        atlas.tile('stock'+str(i),3+i*512,1062,interior(i))
    for i in range(6):
        atlas.tile('bay'+str(i),4+i*341,1453,window(i))
    for i,col in enumerate([RED, BLUE, GREEN, MANGO]):
        img, d = panel(506,250,col)
        for j in range(0,506,72):
            d.rectangle((j,0,j+31,250),IVORY)
            d.line((j+34,0,j+34,250),DARK,2)
        for j in range(10,506,24):
            d.line((j,0,j,250),'#baa577',1)
        d.rectangle((0,213,505,231),col)
        atlas.tile('awning'+str(i),3+i*512,1785,img)
    atlas.save('street', 'shops', 164)


if __name__ == '__main__':
    street()
