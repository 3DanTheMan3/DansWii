#pragma once
#ifdef __cplusplus
extern "C" {
#endif
__attribute__((import_module("m"),import_name("sin"))) double js_sin(double);
__attribute__((import_module("m"),import_name("cos"))) double js_cos(double);
__attribute__((import_module("m"),import_name("acos"))) double js_acos(double);
__attribute__((import_module("m"),import_name("atan2"))) double js_atan2(double,double);
__attribute__((import_module("m"),import_name("pow"))) double js_pow(double,double);
static inline float sinf(float x){return (float)js_sin(x);} static inline float cosf(float x){return (float)js_cos(x);} static inline float acosf(float x){return (float)js_acos(x);} static inline float atan2f(float y,float x){return (float)js_atan2(y,x);} static inline float powf(float x,float y){return (float)js_pow(x,y);}
static inline float tanf(float x){return sinf(x)/cosf(x);}
static inline float sqrtf(float x){return __builtin_sqrtf(x);} static inline float floorf(float x){return __builtin_floorf(x);} static inline float ceilf(float x){return __builtin_ceilf(x);} static inline float fabsf(float x){return __builtin_fabsf(x);}
static inline float roundf(float x){return __builtin_floorf(x+.5f);} static inline double sqrt(double x){return __builtin_sqrt(x);} static inline double floor(double x){return __builtin_floor(x);} static inline double ceil(double x){return __builtin_ceil(x);} static inline double fabs(double x){return __builtin_fabs(x);}
static inline int isfinite(float x){return __builtin_isfinite(x);}
#ifdef __cplusplus
}
static inline float fabs(float x){return __builtin_fabsf(x);}
#endif
