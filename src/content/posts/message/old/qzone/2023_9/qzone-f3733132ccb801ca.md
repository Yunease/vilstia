---
title: mess
tags: [mess]
mood: 开心
mood_level: 2
published: 2023-09-28T18:41:23
---

有编译器的跑一下这个试试qwq
#define QWQ 20
#include<stdio.h>
#include <unistd.h>
int main()
{
 const long long int a=6;
 float c=0,d=0;
 c=1;
 d=1;
 do
 {
 printf("大笨蛋！大笨蛋！大笨蛋！大笨蛋！\a\n");
 sleep(1);
 c++;
 }while(c!=QWQ);
 printf("真是的！就知道欺负别人！\n");
 printf("唔");
 do
 {
 printf(".");
 sleep(1);
 d++;
 }while(d!=a);
 printf("\n哼，真没办法～原谅你啦！\n");
 return 0;
}
