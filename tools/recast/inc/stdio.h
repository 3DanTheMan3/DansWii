#pragma once
#include <stdarg.h>
#include <stddef.h>
static inline int vsnprintf(char*b,size_t n,const char*,va_list){if(n)b[0]=0;return 0;}
