#pragma once
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
void*malloc(size_t);void free(void*);void qsort(void*,size_t,size_t,int(*)(const void*,const void*));int abs(int);
#ifdef __cplusplus
}
#endif
