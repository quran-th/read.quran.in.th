<template>
  <!-- Contents (left) and study panel (right) are sticky columns; the window stays the scroller -->
  <div class="flex w-full items-start">
    <slot name="left" />
    <div class="flex min-w-0 flex-1 justify-center md:px-5 desk:px-8">
      <div class="w-full min-w-0 md:max-w-[700px] lg:max-w-[760px] wide:max-w-[800px]">
        <slot />
      </div>
    </div>
    <slot name="right" />
  </div>
</template>
