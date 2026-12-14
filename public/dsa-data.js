/* DSA prep data. SHEET: the tracked problem list (NeetCode/Blind-style), [slug, title, difficulty, topic];
   slugs match leetcode.com/problems/<slug>. JUDGE: problems solvable in the built-in judge.
   fn = method name (same in JS and Python), p = params, tests = [[args], expected] (the first `ex`, default 3, are the visible examples),
   any = 1 compares the outer array in any order, 2 compares nested arrays in any order too.
   Statements are written in our own words. */
const SHEET = `
two-sum|Two Sum|E|Arrays & Hashing
contains-duplicate|Contains Duplicate|E|Arrays & Hashing
valid-anagram|Valid Anagram|E|Arrays & Hashing
group-anagrams|Group Anagrams|M|Arrays & Hashing
top-k-frequent-elements|Top K Frequent Elements|M|Arrays & Hashing
product-of-array-except-self|Product of Array Except Self|M|Arrays & Hashing
longest-consecutive-sequence|Longest Consecutive Sequence|M|Arrays & Hashing
valid-sudoku|Valid Sudoku|M|Arrays & Hashing
encode-and-decode-strings|Encode and Decode Strings|M|Arrays & Hashing
valid-palindrome|Valid Palindrome|E|Two Pointers
3sum|3Sum|M|Two Pointers
container-with-most-water|Container With Most Water|M|Two Pointers
trapping-rain-water|Trapping Rain Water|H|Two Pointers
best-time-to-buy-and-sell-stock|Best Time to Buy and Sell Stock|E|Sliding Window
longest-substring-without-repeating-characters|Longest Substring Without Repeating Characters|M|Sliding Window
longest-repeating-character-replacement|Longest Repeating Character Replacement|M|Sliding Window
permutation-in-string|Permutation in String|M|Sliding Window
minimum-window-substring|Minimum Window Substring|H|Sliding Window
valid-parentheses|Valid Parentheses|E|Stack
min-stack|Min Stack|M|Stack
evaluate-reverse-polish-notation|Evaluate Reverse Polish Notation|M|Stack
daily-temperatures|Daily Temperatures|M|Stack
largest-rectangle-in-histogram|Largest Rectangle in Histogram|H|Stack
binary-search|Binary Search|E|Binary Search
search-a-2d-matrix|Search a 2D Matrix|M|Binary Search
koko-eating-bananas|Koko Eating Bananas|M|Binary Search
find-minimum-in-rotated-sorted-array|Find Minimum in Rotated Sorted Array|M|Binary Search
search-in-rotated-sorted-array|Search in Rotated Sorted Array|M|Binary Search
median-of-two-sorted-arrays|Median of Two Sorted Arrays|H|Binary Search
reverse-linked-list|Reverse Linked List|E|Linked List
merge-two-sorted-lists|Merge Two Sorted Lists|E|Linked List
linked-list-cycle|Linked List Cycle|E|Linked List
reorder-list|Reorder List|M|Linked List
remove-nth-node-from-end-of-list|Remove Nth Node From End of List|M|Linked List
lru-cache|LRU Cache|M|Linked List
merge-k-sorted-lists|Merge k Sorted Lists|H|Linked List
invert-binary-tree|Invert Binary Tree|E|Trees
maximum-depth-of-binary-tree|Maximum Depth of Binary Tree|E|Trees
same-tree|Same Tree|E|Trees
subtree-of-another-tree|Subtree of Another Tree|E|Trees
lowest-common-ancestor-of-a-binary-search-tree|Lowest Common Ancestor of a BST|M|Trees
binary-tree-level-order-traversal|Binary Tree Level Order Traversal|M|Trees
validate-binary-search-tree|Validate Binary Search Tree|M|Trees
kth-smallest-element-in-a-bst|Kth Smallest Element in a BST|M|Trees
construct-binary-tree-from-preorder-and-inorder-traversal|Construct Binary Tree from Preorder and Inorder|M|Trees
binary-tree-maximum-path-sum|Binary Tree Maximum Path Sum|H|Trees
serialize-and-deserialize-binary-tree|Serialize and Deserialize Binary Tree|H|Trees
implement-trie-prefix-tree|Implement Trie (Prefix Tree)|M|Tries
design-add-and-search-words-data-structure|Design Add and Search Words|M|Tries
word-search-ii|Word Search II|H|Tries
kth-largest-element-in-a-stream|Kth Largest Element in a Stream|E|Heap
last-stone-weight|Last Stone Weight|E|Heap
task-scheduler|Task Scheduler|M|Heap
find-median-from-data-stream|Find Median from Data Stream|H|Heap
subsets|Subsets|M|Backtracking
combination-sum|Combination Sum|M|Backtracking
permutations|Permutations|M|Backtracking
word-search|Word Search|M|Backtracking
n-queens|N-Queens|H|Backtracking
number-of-islands|Number of Islands|M|Graphs
clone-graph|Clone Graph|M|Graphs
rotting-oranges|Rotting Oranges|M|Graphs
pacific-atlantic-water-flow|Pacific Atlantic Water Flow|M|Graphs
course-schedule|Course Schedule|M|Graphs
graph-valid-tree|Graph Valid Tree|M|Graphs
number-of-connected-components-in-an-undirected-graph|Number of Connected Components|M|Graphs
word-ladder|Word Ladder|H|Graphs
climbing-stairs|Climbing Stairs|E|1-D DP
house-robber|House Robber|M|1-D DP
house-robber-ii|House Robber II|M|1-D DP
longest-palindromic-substring|Longest Palindromic Substring|M|1-D DP
palindromic-substrings|Palindromic Substrings|M|1-D DP
decode-ways|Decode Ways|M|1-D DP
coin-change|Coin Change|M|1-D DP
maximum-product-subarray|Maximum Product Subarray|M|1-D DP
word-break|Word Break|M|1-D DP
longest-increasing-subsequence|Longest Increasing Subsequence|M|1-D DP
unique-paths|Unique Paths|M|2-D DP
longest-common-subsequence|Longest Common Subsequence|M|2-D DP
edit-distance|Edit Distance|M|2-D DP
maximum-subarray|Maximum Subarray|M|Greedy
jump-game|Jump Game|M|Greedy
jump-game-ii|Jump Game II|M|Greedy
insert-interval|Insert Interval|M|Intervals
merge-intervals|Merge Intervals|M|Intervals
non-overlapping-intervals|Non-overlapping Intervals|M|Intervals
meeting-rooms-ii|Meeting Rooms II|M|Intervals
rotate-image|Rotate Image|M|Math & Geometry
spiral-matrix|Spiral Matrix|M|Math & Geometry
set-matrix-zeroes|Set Matrix Zeroes|M|Math & Geometry
number-of-1-bits|Number of 1 Bits|E|Bit Manipulation
counting-bits|Counting Bits|E|Bit Manipulation
missing-number|Missing Number|E|Bit Manipulation
sum-of-two-integers|Sum of Two Integers|M|Bit Manipulation`.trim().split('\n').map(l => { const [slug, t, d, topic] = l.split('|'); return { slug, t, d, topic }; });

const JUDGE = {
'two-sum': { fn: 'twoSum', p: 'nums,target', any: 1, desc: 'Given an integer array <code>nums</code> and an integer <code>target</code>, return the indices of the two numbers that add up to <code>target</code>. Exactly one valid pair exists, and you may not use the same element twice. Return the indices in any order.',
  tests: [[[[2,7,11,15],9],[0,1]],[[[3,2,4],6],[1,2]],[[[3,3],6],[0,1]],[[[-3,4,3,90],0],[0,2]],[[[0,4,3,0],0],[0,3]],[[[5,75,25],100],[1,2]]] },
'contains-duplicate': { fn: 'containsDuplicate', p: 'nums', desc: 'Return <code>true</code> if any value appears at least twice in <code>nums</code>, and <code>false</code> if every element is distinct.',
  tests: [[[[1,2,3,1]],true],[[[1,2,3,4]],false],[[[1,1,1,3,3,4,3,2,4,2]],true],[[[7]],false],[[[-1,-1]],true]] },
'valid-anagram': { fn: 'isAnagram', p: 's,t', desc: 'Return <code>true</code> if <code>t</code> is an anagram of <code>s</code>: it uses exactly the same letters, the same number of times, in any order.',
  tests: [[['anagram','nagaram'],true],[['rat','car'],false],[['a','ab'],false],[['aacc','ccac'],false],[['listen','silent'],true]] },
'group-anagrams': { fn: 'groupAnagrams', p: 'strs', any: 2, desc: 'Group the strings in <code>strs</code> that are anagrams of each other. Return the groups in any order.',
  tests: [[[['eat','tea','tan','ate','nat','bat']],[['bat'],['nat','tan'],['ate','eat','tea']]],[[['']],[['']]],[[['a']],[['a']]],[[['ab','ba','abc','cab','x']],[['ab','ba'],['abc','cab'],['x']]]] },
'top-k-frequent-elements': { fn: 'topKFrequent', p: 'nums,k', any: 1, desc: 'Return the <code>k</code> most frequent elements of <code>nums</code>, in any order. The answer is guaranteed to be unique.',
  tests: [[[[1,1,1,2,2,3],2],[1,2]],[[[1],1],[1]],[[[4,1,-1,2,-1,2,3],2],[-1,2]],[[[5,5,6,6,6,7],1],[6]]] },
'product-of-array-except-self': { fn: 'productExceptSelf', p: 'nums', desc: 'Return an array <code>answer</code> where <code>answer[i]</code> is the product of every element of <code>nums</code> except <code>nums[i]</code>. Solve it in O(n) without using division.',
  tests: [[[[1,2,3,4]],[24,12,8,6]],[[[-1,1,0,-3,3]],[0,0,9,0,0]],[[[2,3]],[3,2]],[[[0,0]],[0,0]]] },
'longest-consecutive-sequence': { fn: 'longestConsecutive', p: 'nums', desc: 'Given an unsorted array <code>nums</code>, return the length of the longest run of consecutive integers it contains. Aim for O(n).',
  tests: [[[[100,4,200,1,3,2]],4],[[[0,3,7,2,5,8,4,6,0,1]],9],[[[]],0],[[[1,0,1,2]],3]] },
'valid-palindrome': { fn: 'isPalindrome', p: 's', desc: 'After lower-casing <code>s</code> and removing every non-alphanumeric character, does it read the same forwards and backwards? Return <code>true</code> or <code>false</code>.',
  tests: [[['A man, a plan, a canal: Panama'],true],[['race a car'],false],[[' '],true],[['0P'],false],[['ab_a'],true]] },
'3sum': { fn: 'threeSum', p: 'nums', any: 2, desc: 'Return every unique triplet <code>[a, b, c]</code> of elements at distinct positions in <code>nums</code> with <code>a + b + c == 0</code>. Triplets and their elements may be in any order, but no triplet may repeat.',
  tests: [[[[-1,0,1,2,-1,-4]],[[-1,-1,2],[-1,0,1]]],[[[0,1,1]],[]],[[[0,0,0]],[[0,0,0]]],[[[-2,0,1,1,2]],[[-2,0,2],[-2,1,1]]],[[[0,0,0,0]],[[0,0,0]]]] },
'container-with-most-water': { fn: 'maxArea', p: 'height', desc: 'Vertical lines stand at each index <code>i</code> with height <code>height[i]</code>. Pick two lines that, together with the x-axis, hold the most water, and return that amount.',
  tests: [[[[1,8,6,2,5,4,8,3,7]],49],[[[1,1]],1],[[[4,3,2,1,4]],16],[[[1,2,1]],2]] },
'trapping-rain-water': { fn: 'trap', p: 'height', desc: '<code>height</code> is an elevation map where every bar has width 1. Return how many units of rain water are trapped between the bars.',
  tests: [[[[0,1,0,2,1,0,1,3,2,1,2,1]],6],[[[4,2,0,3,2,5]],9],[[[1]],0],[[[5,4,1,2]],1]] },
'best-time-to-buy-and-sell-stock': { fn: 'maxProfit', p: 'prices', desc: '<code>prices[i]</code> is a stock price on day <code>i</code>. Buy on one day and sell on a later day. Return the maximum profit, or <code>0</code> if no profit is possible.',
  tests: [[[[7,1,5,3,6,4]],5],[[[7,6,4,3,1]],0],[[[1]],0],[[[2,4,1]],2],[[[3,2,6,5,0,3]],4]] },
'longest-substring-without-repeating-characters': { fn: 'lengthOfLongestSubstring', p: 's', desc: 'Return the length of the longest substring of <code>s</code> in which no character repeats.',
  tests: [[['abcabcbb'],3],[['bbbbb'],1],[['pwwkew'],3],[[''],0],[['dvdf'],3],[[' '],1],[['abba'],2]] },
'longest-repeating-character-replacement': { fn: 'characterReplacement', p: 's,k', desc: '<code>s</code> holds uppercase letters. You may change at most <code>k</code> characters to any other uppercase letter. Return the length of the longest substring of one repeated letter you can get.',
  tests: [[['ABAB',2],4],[['AABABBA',1],4],[['A',0],1],[['AAAA',0],4]] },
'permutation-in-string': { fn: 'checkInclusion', p: 's1,s2', desc: 'Return <code>true</code> if some permutation of <code>s1</code> appears as a contiguous substring of <code>s2</code>.',
  tests: [[['ab','eidbaooo'],true],[['ab','eidboaoo'],false],[['adc','dcda'],true],[['abc','ab'],false]] },
'minimum-window-substring': { fn: 'minWindow', p: 's,t', desc: 'Return the shortest substring of <code>s</code> that contains every character of <code>t</code> (duplicates included). Return <code>""</code> if there is none. The answer is unique.',
  tests: [[['ADOBECODEBANC','ABC'],'BANC'],[['a','a'],'a'],[['a','aa'],''],[['ab','b'],'b']] },
'valid-parentheses': { fn: 'isValid', p: 's', desc: '<code>s</code> contains only <code>()[]{}</code>. Return <code>true</code> if every bracket is closed by the same type, in the correct order.',
  tests: [[['()'],true],[['()[]{}'],true],[['(]'],false],[['([)]'],false],[['{[]}'],true],[['('],false],[[']'],false]] },
'evaluate-reverse-polish-notation': { fn: 'evalRPN', p: 'tokens', desc: 'Evaluate an arithmetic expression given in Reverse Polish Notation. Operators are <code>+ - * /</code>; division truncates toward zero.',
  tests: [[[['2','1','+','3','*']],9],[[['4','13','5','/','+']],6],[[['10','6','9','3','+','-11','*','/','*','17','+','5','+']],22],[[['3','-2','/']],-1]] },
'daily-temperatures': { fn: 'dailyTemperatures', p: 'temperatures', desc: 'For each day, return how many days you must wait for a warmer temperature, or <code>0</code> if no warmer day comes.',
  tests: [[[[73,74,75,71,69,72,76,73]],[1,1,4,2,1,1,0,0]],[[[30,40,50,60]],[1,1,1,0]],[[[30,60,90]],[1,1,0]],[[[50]],[0]]] },
'largest-rectangle-in-histogram': { fn: 'largestRectangleArea', p: 'heights', desc: '<code>heights</code> describes a histogram whose bars have width 1. Return the area of the largest rectangle that fits inside it.',
  tests: [[[[2,1,5,6,2,3]],10],[[[2,4]],4],[[[1]],1],[[[2,1,2]],3]] },
'binary-search': { fn: 'search', p: 'nums,target', desc: '<code>nums</code> is sorted ascending with distinct values. Return the index of <code>target</code>, or <code>-1</code> if it is absent. Your solution must run in O(log n).',
  tests: [[[[-1,0,3,5,9,12],9],4],[[[-1,0,3,5,9,12],2],-1],[[[5],5],0],[[[2,5],0],-1],[[[2,5],5],1]] },
'search-a-2d-matrix': { fn: 'searchMatrix', p: 'matrix,target', desc: 'Every row of <code>matrix</code> is sorted, and each row starts after the previous row ends. Return whether <code>target</code> is in the matrix, in O(log(m·n)).',
  tests: [[[[[1,3,5,7],[10,11,16,20],[23,30,34,60]],3],true],[[[[1,3,5,7],[10,11,16,20],[23,30,34,60]],13],false],[[[[1]],1],true],[[[[1,3]],3],true]] },
'koko-eating-bananas': { fn: 'minEatingSpeed', p: 'piles,h', desc: 'Koko eats up to <code>k</code> bananas from one pile per hour (a smaller pile still takes a full hour). Return the smallest <code>k</code> that lets her finish every pile within <code>h</code> hours.',
  tests: [[[[3,6,7,11],8],4],[[[30,11,23,4,20],5],30],[[[30,11,23,4,20],6],23],[[[312884470],312884469],2]] },
'find-minimum-in-rotated-sorted-array': { fn: 'findMin', p: 'nums', desc: 'A sorted array of distinct values was rotated some number of times. Return its minimum element in O(log n).',
  tests: [[[[3,4,5,1,2]],1],[[[4,5,6,7,0,1,2]],0],[[[11,13,15,17]],11],[[[2,1]],1]] },
'search-in-rotated-sorted-array': { fn: 'search', p: 'nums,target', desc: 'A sorted array of distinct values was rotated at an unknown pivot. Return the index of <code>target</code>, or <code>-1</code>, in O(log n).',
  tests: [[[[4,5,6,7,0,1,2],0],4],[[[4,5,6,7,0,1,2],3],-1],[[[1],0],-1],[[[3,1],1],1],[[[5,1,3],5],0]] },
'median-of-two-sorted-arrays': { fn: 'findMedianSortedArrays', p: 'nums1,nums2', desc: 'Return the median of the two sorted arrays taken together. Aim for O(log(m+n)).',
  tests: [[[[1,3],[2]],2],[[[1,2],[3,4]],2.5],[[[],[1]],1],[[[0,0],[0,0]],0],[[[2],[]],2]] },
'subsets': { fn: 'subsets', p: 'nums', any: 2, desc: 'Return every subset (the power set) of <code>nums</code>, whose elements are distinct. No duplicates; any order.',
  tests: [[[[1,2,3]],[[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]]],[[[0]],[[],[0]]]], ex: 2 },
'combination-sum': { fn: 'combinationSum', p: 'candidates,target', any: 2, desc: 'Return all unique combinations of <code>candidates</code> (distinct numbers, each usable any number of times) that sum to <code>target</code>, in any order.',
  tests: [[[[2,3,6,7],7],[[2,2,3],[7]]],[[[2,3,5],8],[[2,2,2,2],[2,3,3],[3,5]]],[[[2],1],[]]] },
'permutations': { fn: 'permute', p: 'nums', any: 1, desc: 'Return every permutation of the distinct integers in <code>nums</code>, in any order.',
  tests: [[[[1,2,3]],[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]],[[[0,1]],[[0,1],[1,0]]],[[[1]],[[1]]]] },
'word-search': { fn: 'exist', p: 'board,word', desc: 'Return <code>true</code> if <code>word</code> can be traced on the grid <code>board</code> through horizontally or vertically adjacent cells, using each cell at most once.',
  tests: [[[[['A','B','C','E'],['S','F','C','S'],['A','D','E','E']],'ABCCED'],true],[[[['A','B','C','E'],['S','F','C','S'],['A','D','E','E']],'SEE'],true],[[[['A','B','C','E'],['S','F','C','S'],['A','D','E','E']],'ABCB'],false],[[[['a']],'a'],true]] },
'number-of-islands': { fn: 'numIslands', p: 'grid', desc: 'In a grid of <code>"1"</code> (land) and <code>"0"</code> (water), return the number of islands. An island is land connected horizontally or vertically.',
  tests: [[[[['1','1','1','1','0'],['1','1','0','1','0'],['1','1','0','0','0'],['0','0','0','0','0']]],1],[[[['1','1','0','0','0'],['1','1','0','0','0'],['0','0','1','0','0'],['0','0','0','1','1']]],3],[[[['1']]],1],[[[['0']]],0],[[[['1','0','1'],['0','1','0'],['1','0','1']]],5]] },
'rotting-oranges': { fn: 'orangesRotting', p: 'grid', desc: 'Cells are <code>0</code> empty, <code>1</code> fresh orange, <code>2</code> rotten orange. Each minute, fresh oranges next to a rotten one (4 directions) rot. Return the minutes until none are fresh, or <code>-1</code> if that never happens.',
  tests: [[[[[2,1,1],[1,1,0],[0,1,1]]],4],[[[[2,1,1],[0,1,1],[1,0,1]]],-1],[[[[0,2]]],0],[[[[1]]],-1]] },
'course-schedule': { fn: 'canFinish', p: 'numCourses,prerequisites', desc: '<code>prerequisites[i] = [a, b]</code> means course <code>b</code> must be taken before <code>a</code>. Return whether all <code>numCourses</code> courses can be finished.',
  tests: [[[2,[[1,0]]],true],[[2,[[1,0],[0,1]]],false],[[3,[]],true],[[4,[[1,0],[2,1],[3,2],[1,3]]],false]] },
'climbing-stairs': { fn: 'climbStairs', p: 'n', desc: 'You climb a staircase of <code>n</code> steps, 1 or 2 steps at a time. In how many distinct ways can you reach the top?',
  tests: [[[2],2],[[3],3],[[1],1],[[5],8],[[10],89],[[45],1836311903]] },
'house-robber': { fn: 'rob', p: 'nums', desc: '<code>nums[i]</code> is the money in house <code>i</code> on a street. You cannot rob two adjacent houses. Return the most money you can rob.',
  tests: [[[[1,2,3,1]],4],[[[2,7,9,3,1]],12],[[[2,1,1,2]],4],[[[0]],0]] },
'house-robber-ii': { fn: 'rob', p: 'nums', desc: 'Same as House Robber, but the houses stand in a circle: the first and last houses are adjacent.',
  tests: [[[[2,3,2]],3],[[[1,2,3,1]],4],[[[1,2,3]],3],[[[1]],1]] },
'palindromic-substrings': { fn: 'countSubstrings', p: 's', desc: 'Return how many substrings of <code>s</code> are palindromes. Substrings at different positions count separately.',
  tests: [[['abc'],3],[['aaa'],6],[['a'],1],[['abba'],6]] },
'decode-ways': { fn: 'numDecodings', p: 's', desc: 'Letters map to numbers <code>A=1 … Z=26</code>. Return how many ways the digit string <code>s</code> can be decoded back into letters.',
  tests: [[['12'],2],[['226'],3],[['06'],0],[['11106'],2],[['10'],1]] },
'coin-change': { fn: 'coinChange', p: 'coins,amount', desc: 'Return the fewest coins (unlimited supply of each denomination in <code>coins</code>) that add up to <code>amount</code>, or <code>-1</code> if it cannot be made.',
  tests: [[[[1,2,5],11],3],[[[2],3],-1],[[[1],0],0],[[[2,5,10,1],27],4],[[[186,419,83,408],6249],20]] },
'maximum-product-subarray': { fn: 'maxProduct', p: 'nums', desc: 'Return the largest product of any non-empty contiguous subarray of <code>nums</code>.',
  tests: [[[[2,3,-2,4]],6],[[[-2,0,-1]],0],[[[-2,3,-4]],24],[[[-2]],-2]] },
'word-break': { fn: 'wordBreak', p: 's,wordDict', desc: 'Return <code>true</code> if <code>s</code> can be split into a sequence of words from <code>wordDict</code> (words may be reused).',
  tests: [[['leetcode',['leet','code']],true],[['applepenapple',['apple','pen']],true],[['catsandog',['cats','dog','sand','and','cat']],false],[['a',['b']],false]] },
'longest-increasing-subsequence': { fn: 'lengthOfLIS', p: 'nums', desc: 'Return the length of the longest strictly increasing subsequence of <code>nums</code>.',
  tests: [[[[10,9,2,5,3,7,101,18]],4],[[[0,1,0,3,2,3]],4],[[[7,7,7,7]],1],[[[4,10,4,3,8,9]],3]] },
'unique-paths': { fn: 'uniquePaths', p: 'm,n', desc: 'A robot starts at the top-left of an <code>m × n</code> grid and moves only right or down. How many distinct paths reach the bottom-right corner?',
  tests: [[[3,7],28],[[3,2],3],[[1,1],1],[[10,10],48620]] },
'longest-common-subsequence': { fn: 'longestCommonSubsequence', p: 'text1,text2', desc: 'Return the length of the longest subsequence shared by <code>text1</code> and <code>text2</code>, or <code>0</code> if there is none.',
  tests: [[['abcde','ace'],3],[['abc','abc'],3],[['abc','def'],0],[['bsbininm','jmjkbkjkv'],1]] },
'edit-distance': { fn: 'minDistance', p: 'word1,word2', desc: 'Return the minimum number of single-character inserts, deletes and replacements that turn <code>word1</code> into <code>word2</code>.',
  tests: [[['horse','ros'],3],[['intention','execution'],5],[['','a'],1],[['abc','abc'],0]] },
'maximum-subarray': { fn: 'maxSubArray', p: 'nums', desc: 'Return the largest sum of any non-empty contiguous subarray of <code>nums</code>.',
  tests: [[[[-2,1,-3,4,-1,2,1,-5,4]],6],[[[1]],1],[[[5,4,-1,7,8]],23],[[[-3,-1,-2]],-1]] },
'jump-game': { fn: 'canJump', p: 'nums', desc: 'You start at index 0; <code>nums[i]</code> is the longest jump you can make from <code>i</code>. Return whether you can reach the last index.',
  tests: [[[[2,3,1,1,4]],true],[[[3,2,1,0,4]],false],[[[0]],true],[[[2,0,0]],true],[[[1,0,1]],false]] },
'jump-game-ii': { fn: 'jump', p: 'nums', desc: 'As in Jump Game, but the last index is always reachable. Return the fewest jumps needed to reach it.',
  tests: [[[[2,3,1,1,4]],2],[[[2,3,0,1,4]],2],[[[0]],0],[[[1,2,3]],2]] },
'insert-interval': { fn: 'insert', p: 'intervals,newInterval', desc: '<code>intervals</code> are non-overlapping and sorted by start. Insert <code>newInterval</code>, merging where needed, and return the sorted result.',
  tests: [[[[[1,3],[6,9]],[2,5]],[[1,5],[6,9]]],[[[[1,2],[3,5],[6,7],[8,10],[12,16]],[4,8]],[[1,2],[3,10],[12,16]]],[[[],[5,7]],[[5,7]]]] },
'merge-intervals': { fn: 'merge', p: 'intervals', any: 1, desc: 'Merge all overlapping intervals and return the non-overlapping intervals that cover every input interval.',
  tests: [[[[[1,3],[2,6],[8,10],[15,18]]],[[1,6],[8,10],[15,18]]],[[[[1,4],[4,5]]],[[1,5]]],[[[[1,4],[0,4]]],[[0,4]]],[[[[1,4],[2,3]]],[[1,4]]]] },
'non-overlapping-intervals': { fn: 'eraseOverlapIntervals', p: 'intervals', desc: 'Return the fewest intervals to remove so the rest do not overlap. Intervals that only touch, like <code>[1,2]</code> and <code>[2,3]</code>, do not overlap.',
  tests: [[[[[1,2],[2,3],[3,4],[1,3]]],1],[[[[1,2],[1,2],[1,2]]],2],[[[[1,2],[2,3]]],0]] },
'spiral-matrix': { fn: 'spiralOrder', p: 'matrix', desc: 'Return all elements of <code>matrix</code> in clockwise spiral order, starting at the top-left.',
  tests: [[[[[1,2,3],[4,5,6],[7,8,9]]],[1,2,3,6,9,8,7,4,5]],[[[[1,2,3,4],[5,6,7,8],[9,10,11,12]]],[1,2,3,4,8,12,11,10,9,5,6,7]],[[[[7]]],[7]]] },
'number-of-1-bits': { fn: 'hammingWeight', p: 'n', desc: 'Return the number of set bits (1s) in the binary form of the positive integer <code>n</code>.',
  tests: [[[11],3],[[128],1],[[2147483645],30]] },
'counting-bits': { fn: 'countBits', p: 'n', desc: 'Return an array <code>ans</code> of length <code>n + 1</code> where <code>ans[i]</code> is the number of 1 bits in <code>i</code>.',
  tests: [[[2],[0,1,1]],[[5],[0,1,1,2,1,2]],[[0],[0]]] },
'missing-number': { fn: 'missingNumber', p: 'nums', desc: '<code>nums</code> holds <code>n</code> distinct numbers from the range <code>[0, n]</code>. Return the one number in the range that is missing.',
  tests: [[[[3,0,1]],2],[[[0,1]],2],[[[9,6,4,2,3,5,7,0,1]],8],[[[0]],1]] },
'sum-of-two-integers': { fn: 'getSum', p: 'a,b', desc: 'Return <code>a + b</code> without using the <code>+</code> or <code>-</code> operators. Inputs are 32-bit signed integers.',
  tests: [[[1,2],3],[[2,3],5],[[-1,1],0],[[-5,-7],-12]] },
};
