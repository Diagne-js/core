<div class="p-3">
  <span class="bg-yellow-100 bg-yellow-200 bg-yellow-300 bg-yellow-400 bg-yellow-500 bg-yellow-600 bg-yellow-700 bg-yellow-800 bg-yellow-900"></span>
  <h1 class="text-2xl">Di Counter</h1>
  <Counter count={count} ...c />
</div>


<script>
   import Counter from "./Counter.di"

   const count = newReactive(0)

   const c = {
    class: () => "border-2 border-slate-200 rounded-xl p-3 bg-yellow-"+count()*100,
    onclick: () => count.increment()
   }
   
</script>

