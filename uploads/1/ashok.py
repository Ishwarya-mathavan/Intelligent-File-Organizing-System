nums=range(0,1001)
l=list(nums)


r=[]
for n in l:
    for i in range(1,len(nums)):
        if n%i==0:
            pass
        else:
            r.append(n)

print(r)
                   
